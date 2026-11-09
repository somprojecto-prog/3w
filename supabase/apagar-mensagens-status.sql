-- =====================================================================
--  3W Store — Apagar (mensagens, produtos, vídeos) + Etiquetas de conversa + STATUS
--  Corre este ficheiro UMA vez no Supabase → SQL Editor → Run.
--  Pode ser repetido sem problema (tudo é "if not exists" / "or replace").
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) APAGAR PRODUTOS E VÍDEOS — cada pessoa pode apagar o que é seu
-- ---------------------------------------------------------------------
grant delete on public.products to authenticated;
grant delete on public.videos   to authenticated;

drop policy if exists "dono apaga o seu produto" on public.products;
create policy "dono apaga o seu produto" on public.products
  for delete to authenticated using (seller_id = auth.uid());

drop policy if exists "dono apaga o seu video" on public.videos;
create policy "dono apaga o seu video" on public.videos
  for delete to authenticated using (user_id = auth.uid());

-- Ficheiros: cada pessoa pode apagar os ficheiros da sua própria pasta
drop policy if exists "apagar os meus ficheiros 3w" on storage.objects;
create policy "apagar os meus ficheiros 3w" on storage.objects
  for delete to authenticated
  using (bucket_id in ('anuncios','videos','chat-media','status')
         and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------
-- 2) APAGAR MENSAGENS
--    • "Apagar para mim"   → qualquer pessoa da conversa (esconde só para si)
--    • "Apagar para todos" → só quem enviou (a mensagem desaparece dos dois lados)
-- ---------------------------------------------------------------------
alter table public.chat_messages add column if not exists hidden_for uuid[] not null default '{}';

create or replace function public.chat_delete_message(p_id text, p_all boolean default false)
returns text
language plpgsql security definer set search_path = public
as $$
declare m public.chat_messages;
begin
  if auth.uid() is null then raise exception 'SEM_SESSAO: Inicia sessão primeiro'; end if;
  select * into m from public.chat_messages where id::text = p_id;
  if not found then return 'gone'; end if;
  if m.sender_id <> auth.uid() and m.receiver_id <> auth.uid() then
    raise exception 'SEM_PERMISSAO: Esta mensagem não é tua';
  end if;
  if p_all then
    if m.sender_id <> auth.uid() then
      raise exception 'SEM_PERMISSAO: Só quem enviou pode apagar para todos';
    end if;
    delete from public.chat_messages where id = m.id;
    return 'deleted';
  end if;
  update public.chat_messages
     set hidden_for = array_append(hidden_for, auth.uid())
   where id = m.id and not (auth.uid() = any(hidden_for));
  return 'hidden';
end $$;

-- Apagar a conversa inteira (só para mim)
create or replace function public.chat_hide_conversation(p_other uuid)
returns integer
language plpgsql security definer set search_path = public
as $$
declare n integer;
begin
  if auth.uid() is null then raise exception 'SEM_SESSAO: Inicia sessão primeiro'; end if;
  update public.chat_messages
     set hidden_for = array_append(hidden_for, auth.uid())
   where ((sender_id = auth.uid() and receiver_id = p_other) or (sender_id = p_other and receiver_id = auth.uid()))
     and not (auth.uid() = any(hidden_for));
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.chat_delete_message(text, boolean) from public, anon;
revoke all on function public.chat_hide_conversation(uuid)       from public, anon;
grant execute on function public.chat_delete_message(text, boolean) to authenticated;
grant execute on function public.chat_hide_conversation(uuid)       to authenticated;

-- ---------------------------------------------------------------------
-- 3) ETIQUETAS DE CONVERSA (Amigo, Parceria, Cliente, Fornecedor)
--    Cada pessoa organiza as suas conversas; só ela vê as etiquetas.
-- ---------------------------------------------------------------------
create table if not exists public.chat_labels (
  owner_id  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  other_id  uuid not null references auth.users(id) on delete cascade,
  label     text not null check (label in ('amigo','parceria','cliente','fornecedor')),
  updated_at timestamptz not null default now(),
  primary key (owner_id, other_id)
);
grant select, insert, update, delete on public.chat_labels to authenticated;
grant all on public.chat_labels to service_role;
alter table public.chat_labels enable row level security;

drop policy if exists "as minhas etiquetas" on public.chat_labels;
create policy "as minhas etiquetas" on public.chat_labels
  for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- ---------------------------------------------------------------------
-- 4) STATUS (24 horas) — texto, foto, vídeo ou produto
-- ---------------------------------------------------------------------
create table if not exists public.statuses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind        text not null default 'text' check (kind in ('text','image','video','product')),
  body        text check (body is null or char_length(body) <= 700),
  media_url   text,
  bg          text,
  product     jsonb,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default (now() + interval '24 hours')
);
create index if not exists statuses_live_idx on public.statuses (expires_at desc, user_id);

grant select, insert, delete on public.statuses to authenticated;
grant all on public.statuses to service_role;
alter table public.statuses enable row level security;

-- Estilo (letra) e privacidade, como no WhatsApp
alter table public.statuses add column if not exists font text;
alter table public.statuses add column if not exists audience text not null default 'todos';
do $$ begin
  alter table public.statuses add constraint statuses_audience_chk check (audience in ('todos','amigos'));
exception when duplicate_object then null; end $$;

-- São amigos? (usado pela privacidade "Só amigos")
create or replace function public.sao_amigos(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.friendships f
                  where f.status = 'accepted'
                    and ((f.requester_id = a and f.addressee_id = b) or (f.requester_id = b and f.addressee_id = a)))
$$;
revoke all on function public.sao_amigos(uuid, uuid) from public, anon;
grant execute on function public.sao_amigos(uuid, uuid) to authenticated;

-- Segue? (só quem segue vê o status)
create or replace function public.segue(quem uuid, alvo uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.follows f where f.follower_id = quem and f.following_id = alvo)
$$;
revoke all on function public.segue(uuid, uuid) from public, anon;
grant execute on function public.segue(uuid, uuid) to authenticated;

drop policy if exists "status visiveis 24h" on public.statuses;
create policy "status visiveis 24h" on public.statuses
  for select to authenticated
  using (user_id = auth.uid()
         or (expires_at > now()
             and public.segue(auth.uid(), user_id)
             and (audience = 'todos' or public.sao_amigos(user_id, auth.uid()))));

drop policy if exists "publicar o meu status" on public.statuses;
create policy "publicar o meu status" on public.statuses
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "apagar o meu status" on public.statuses;
create policy "apagar o meu status" on public.statuses
  for delete to authenticated
  using (user_id = auth.uid());

-- Limite anti-spam: no máximo 30 status em 24 horas por pessoa; prazo sempre 24h
create or replace function public.statuses_before_insert()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  new.user_id    := auth.uid();
  new.created_at := now();
  new.expires_at := now() + interval '24 hours';
  if (select count(*) from public.statuses where user_id = new.user_id and created_at > now() - interval '24 hours') >= 30 then
    raise exception 'LIMITE: Já publicaste muitos status hoje';
  end if;
  return new;
end $$;
drop trigger if exists statuses_before_insert on public.statuses;
create trigger statuses_before_insert before insert on public.statuses
  for each row execute function public.statuses_before_insert();

-- Quem viu cada status (só o dono do status vê a lista)
create table if not exists public.status_views (
  status_id  uuid not null references public.statuses(id) on delete cascade,
  viewer_id  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  viewed_at  timestamptz not null default now(),
  primary key (status_id, viewer_id)
);
grant select, insert on public.status_views to authenticated;
grant all on public.status_views to service_role;
alter table public.status_views enable row level security;

alter table public.status_views add column if not exists liked boolean not null default false;
grant update (liked) on public.status_views to authenticated;

drop policy if exists "gostar do status" on public.status_views;
create policy "gostar do status" on public.status_views
  for update to authenticated using (viewer_id = auth.uid()) with check (viewer_id = auth.uid());

drop policy if exists "registar que vi" on public.status_views;
create policy "registar que vi" on public.status_views
  for insert to authenticated
  with check (viewer_id = auth.uid()
              and exists (select 1 from public.statuses s where s.id = status_id));

drop policy if exists "ver quem viu" on public.status_views;
create policy "ver quem viu" on public.status_views
  for select to authenticated
  using (viewer_id = auth.uid()
         or exists (select 1 from public.statuses s where s.id = status_id and s.user_id = auth.uid()));

-- Pasta de ficheiros pública para fotos/vídeos de status
insert into storage.buckets (id, name, public)
values ('status', 'status', true)
on conflict (id) do update set public = true;

drop policy if exists "enviar o meu status" on storage.objects;
create policy "enviar o meu status" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'status' and (storage.foldername(name))[1] = auth.uid()::text);

-- Tempo real para status novos (ignora se já estiver ligado)
do $$ begin
  alter publication supabase_realtime add table public.statuses;
exception when others then null; end $$;
