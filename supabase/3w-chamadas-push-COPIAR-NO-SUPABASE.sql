-- =====================================================================
-- 3W — MIGRAÇÃO COMPLETA DE CHAMADAS + NOTIFICAÇÕES PUSH
-- Copia TODO este ficheiro para Supabase → SQL Editor → Run.
-- Pode ser executado mais do que uma vez.
-- =====================================================================

-- =====================================================================
-- 3W — Subscrições Web Push para mensagens e chamadas
-- Executar uma vez no Supabase → SQL Editor → Run.
-- =====================================================================

create table if not exists public.chat_push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists chat_push_subscriptions_user_idx
  on public.chat_push_subscriptions (user_id);

alter table public.chat_push_subscriptions enable row level security;

drop policy if exists "push: cada pessoa vê as suas subscrições" on public.chat_push_subscriptions;
create policy "push: cada pessoa vê as suas subscrições"
  on public.chat_push_subscriptions for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "push: cada pessoa apaga as suas subscrições" on public.chat_push_subscriptions;
create policy "push: cada pessoa apaga as suas subscrições"
  on public.chat_push_subscriptions for delete to authenticated
  using (user_id = auth.uid());

create or replace function public.chat_save_push(
  p_endpoint text,
  p_p256dh text,
  p_auth text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if coalesce(length(trim(p_endpoint)),0) < 20
     or coalesce(length(trim(p_p256dh)),0) < 10
     or coalesce(length(trim(p_auth)),0) < 10 then
    raise exception 'PUSH_INVALIDO';
  end if;
  insert into public.chat_push_subscriptions (user_id, endpoint, p256dh, auth, updated_at)
  values (auth.uid(), trim(p_endpoint), trim(p_p256dh), trim(p_auth), now())
  on conflict (endpoint) do update set
    user_id = excluded.user_id,
    p256dh = excluded.p256dh,
    auth = excluded.auth,
    updated_at = now();
end $$;

create or replace function public.chat_remove_push(p_endpoint text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.chat_push_subscriptions
   where user_id = auth.uid() and endpoint = p_endpoint;
end $$;

revoke all on function public.chat_save_push(text,text,text) from public, anon;
revoke all on function public.chat_remove_push(text) from public, anon;
grant execute on function public.chat_save_push(text,text,text) to authenticated;
grant execute on function public.chat_remove_push(text) to authenticated;
grant select, delete on public.chat_push_subscriptions to authenticated;
grant all on public.chat_push_subscriptions to service_role;

notify pgrst, 'reload schema';


-- =====================================================================
-- 3W — Chamadas de voz e vídeo (WebRTC + Supabase Realtime)
-- Executar uma vez em Supabase → SQL Editor → Run.
-- Sinalização apenas; o áudio/vídeo é transmitido entre os aparelhos via WebRTC.
-- =====================================================================

-- Registo das chamadas no histórico da conversa.
-- A migração torna a chamada num tipo de mensagem próprio, sem guardar áudio/vídeo.
do $$
declare c record;
begin
  for c in select conname from pg_constraint
    where conrelid = 'public.chat_messages'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%kind%'
  loop
    execute format('alter table public.chat_messages drop constraint if exists %I', c.conname);
  end loop;
exception when undefined_table then null;
end $$;
do $$
begin
  if to_regclass('public.chat_messages') is not null and not exists (
    select 1 from pg_constraint where conrelid='public.chat_messages'::regclass and conname='chat_messages_kind_check'
  ) then
    alter table public.chat_messages add constraint chat_messages_kind_check check (kind in ('text','image','video','product','call'));
  end if;
end $$;

create table if not exists public.call_sessions (
  id                  uuid primary key default gen_random_uuid(),
  caller_id           uuid not null references auth.users(id) on delete cascade,
  receiver_id         uuid not null references auth.users(id) on delete cascade,
  media_type          text not null check (media_type in ('voice','video')),
  status              text not null default 'ringing'
                      check (status in ('ringing','accepted','rejected','cancelled','missed','ended')),
  created_at          timestamptz not null default now(),
  expires_at          timestamptz not null default (now() + interval '90 seconds'),
  accepted_at         timestamptz,
  ended_at            timestamptz,
  last_activity_at    timestamptz not null default now(),
  call_push_notified_at timestamptz,
  check (caller_id <> receiver_id)
);

alter table public.call_sessions add column if not exists last_activity_at timestamptz not null default now();
alter table public.call_sessions add column if not exists call_push_notified_at timestamptz;

create index if not exists call_sessions_receiver_live_idx
  on public.call_sessions (receiver_id, created_at desc)
  where status = 'ringing';
create index if not exists call_sessions_caller_live_idx
  on public.call_sessions (caller_id, created_at desc)
  where status in ('ringing','accepted');

create table if not exists public.call_signals (
  id          uuid primary key default gen_random_uuid(),
  call_id     uuid not null references public.call_sessions(id) on delete cascade,
  sender_id   uuid not null references auth.users(id) on delete cascade,
  signal_type text not null check (signal_type in ('offer','answer','ice')),
  payload     jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 50000),
  created_at  timestamptz not null default now()
);
create index if not exists call_signals_call_created_idx
  on public.call_signals (call_id, created_at);

alter table public.call_sessions enable row level security;
alter table public.call_signals enable row level security;

-- A sessão só é visível aos dois participantes.
drop policy if exists "3w calls: participants read" on public.call_sessions;
create policy "3w calls: participants read" on public.call_sessions
  for select to authenticated
  using (auth.uid() in (caller_id, receiver_id));

-- O início e as transições de estado passam por RPCs que validam participantes.
revoke all on public.call_sessions from anon, authenticated;
grant select on public.call_sessions to authenticated;

-- Sinais SDP/ICE só podem ser vistos e escritos pelos participantes de uma chamada activa.
drop policy if exists "3w call signals: participants read" on public.call_signals;
create policy "3w call signals: participants read" on public.call_signals
  for select to authenticated
  using (exists (
    select 1 from public.call_sessions c
    where c.id = call_id
      and auth.uid() in (c.caller_id, c.receiver_id)
      and c.status in ('ringing','accepted')
      and c.expires_at > now()
      and (c.status = 'ringing' or c.last_activity_at > now() - interval '90 seconds')
  ));

drop policy if exists "3w call signals: participants write" on public.call_signals;
create policy "3w call signals: participants write" on public.call_signals
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.call_sessions c
      where c.id = call_id
        and c.status in ('ringing','accepted')
        and c.expires_at > now()
        and (c.status = 'ringing' or c.last_activity_at > now() - interval '90 seconds')
        and (
          (signal_type = 'offer' and c.caller_id = auth.uid())
          or (signal_type = 'answer' and c.receiver_id = auth.uid())
          or (signal_type = 'ice' and auth.uid() in (c.caller_id,c.receiver_id))
        )
    )
  );

grant select, insert on public.call_signals to authenticated;

-- Inicia chamada e impede que os mesmos participantes tenham chamadas concorrentes.
create or replace function public.rd_call_start(p_receiver_id uuid, p_media_type text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := auth.uid();
  v_id uuid;
  v_low text;
  v_high text;
begin
  if v_me is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_receiver_id is null or p_receiver_id = v_me then raise exception 'INVALID_RECEIVER'; end if;
  if p_media_type not in ('voice','video') then raise exception 'INVALID_MEDIA_TYPE'; end if;

  v_low := least(v_me::text, p_receiver_id::text);
  v_high := greatest(v_me::text, p_receiver_id::text);
  perform pg_advisory_xact_lock(hashtextextended(v_low, 0));
  perform pg_advisory_xact_lock(hashtextextended(v_high, 0));

  delete from public.call_sessions
    where (status in ('rejected','cancelled','missed','ended') and coalesce(ended_at,created_at) < now() - interval '1 day')
       or expires_at < now() - interval '1 day';

  update public.call_sessions set status='ended', ended_at=coalesce(ended_at,now())
    where status='accepted' and last_activity_at < now() - interval '90 seconds';
  update public.call_sessions set status='missed', ended_at=coalesce(ended_at,now())
    where status='ringing' and expires_at <= now();

  if exists (
    select 1 from public.call_sessions c
    where c.status in ('ringing','accepted') and c.expires_at > now()
      and (c.status = 'ringing' or c.last_activity_at > now() - interval '90 seconds')
      and (c.caller_id in (v_me,p_receiver_id) or c.receiver_id in (v_me,p_receiver_id))
  ) then raise exception 'CALL_BUSY'; end if;

  insert into public.call_sessions (caller_id,receiver_id,media_type)
  values (v_me,p_receiver_id,p_media_type)
  returning id into v_id;
  return v_id;
end $$;

-- Só o destinatário pode aceitar/rejeitar; quem iniciou pode cancelar; qualquer participante pode terminar uma chamada aceite.
create or replace function public.rd_call_transition(p_call_id uuid, p_status text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := auth.uid();
  c public.call_sessions%rowtype;
begin
  if v_me is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into c from public.call_sessions where id = p_call_id for update;
  if not found or v_me not in (c.caller_id,c.receiver_id) then raise exception 'CALL_NOT_FOUND'; end if;

  if p_status = 'accepted' and c.status = 'ringing' and c.receiver_id = v_me and c.expires_at > now() and now() < c.created_at + interval '45 seconds' then
    update public.call_sessions set status='accepted', accepted_at=now(), last_activity_at=now(), expires_at=now()+interval '12 hours' where id=p_call_id;
  elsif p_status = 'rejected' and c.status = 'ringing' and c.receiver_id = v_me then
    update public.call_sessions set status='rejected', ended_at=now() where id=p_call_id;
  elsif p_status = 'cancelled' and c.status = 'ringing' and c.caller_id = v_me then
    update public.call_sessions set status='cancelled', ended_at=now() where id=p_call_id;
  elsif p_status = 'missed' and c.status = 'ringing' and c.caller_id = v_me and now() >= c.created_at + interval '45 seconds' then
    update public.call_sessions set status='missed', ended_at=now() where id=p_call_id;
  elsif p_status = 'ended' and c.status = 'accepted' then
    update public.call_sessions set status='ended', ended_at=now() where id=p_call_id;
  else
    raise exception 'INVALID_CALL_TRANSITION';
  end if;
  if p_status in ('rejected','cancelled','missed','ended') then
    if not exists (select 1 from public.chat_messages where kind='call' and body like '%"call_id":"' || p_call_id::text || '"%') then
      insert into public.chat_messages (sender_id, receiver_id, kind, body)
      values (c.caller_id, c.receiver_id, 'call', jsonb_build_object(
        'call_id', c.id, 'media_type', c.media_type, 'status', p_status,
        'duration', case when c.accepted_at is null then 0 else greatest(0, extract(epoch from (coalesce(c.ended_at, now()) - c.accepted_at))::integer) end
      )::text);
    end if;
  end if;
  return p_status;
end $$;

create or replace function public.rd_call_heartbeat(p_call_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then return false; end if;
  update public.call_sessions
    set last_activity_at=now()
    where id=p_call_id and status='accepted' and v_me in (caller_id,receiver_id) and expires_at > now();
  return found;
end $$;

revoke all on function public.rd_call_start(uuid,text) from public, anon;
revoke all on function public.rd_call_transition(uuid,text) from public, anon;
revoke all on function public.rd_call_heartbeat(uuid) from public, anon;
grant execute on function public.rd_call_start(uuid,text) to authenticated;
grant execute on function public.rd_call_transition(uuid,text) to authenticated;
grant execute on function public.rd_call_heartbeat(uuid) to authenticated;

-- Activar Postgres Changes para receber convites, estados e sinais em tempo real.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='call_sessions'
  ) then
    alter publication supabase_realtime add table public.call_sessions;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='call_signals'
  ) then
    alter publication supabase_realtime add table public.call_signals;
  end if;
end $$;

notify pgrst, 'reload schema';
