-- 3W Marketplace — subscrições Push dos utilizadores
-- Executar uma vez no Supabase SQL Editor. Não contém chaves secretas.
-- Compatível com o contrato usado por api/notificar-*.js e assets/push-auto.js.

create table if not exists public.chat_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Completa instalações anteriores que possam ter criado a tabela sem updated_at.
alter table public.chat_push_subscriptions add column if not exists updated_at timestamptz not null default now();
create unique index if not exists chat_push_subscriptions_endpoint_uidx
  on public.chat_push_subscriptions (endpoint);
create index if not exists chat_push_subscriptions_user_idx
  on public.chat_push_subscriptions (user_id);

alter table public.chat_push_subscriptions enable row level security;

drop policy if exists "push: ler as minhas subscrições" on public.chat_push_subscriptions;
create policy "push: ler as minhas subscrições" on public.chat_push_subscriptions
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "push: inserir as minhas subscrições" on public.chat_push_subscriptions;
create policy "push: inserir as minhas subscrições" on public.chat_push_subscriptions
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "push: actualizar as minhas subscrições" on public.chat_push_subscriptions;
create policy "push: actualizar as minhas subscrições" on public.chat_push_subscriptions
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "push: apagar as minhas subscrições" on public.chat_push_subscriptions;
create policy "push: apagar as minhas subscrições" on public.chat_push_subscriptions
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.chat_push_subscriptions to authenticated;

create or replace function public.chat_save_push(
  p_endpoint text,
  p_p256dh text,
  p_auth text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Sessão necessária para guardar a subscrição Push.' using errcode = '28000';
  end if;
  if p_endpoint is null or length(p_endpoint) < 20 or length(p_endpoint) > 4096
     or p_endpoint !~ '^https://' then
    raise exception 'Endpoint Push inválido.' using errcode = '22023';
  end if;
  if p_p256dh is null or length(p_p256dh) < 20 or length(p_p256dh) > 512
     or p_auth is null or length(p_auth) < 8 or length(p_auth) > 256 then
    raise exception 'Chaves Push inválidas.' using errcode = '22023';
  end if;

  insert into public.chat_push_subscriptions(user_id, endpoint, p256dh, auth, updated_at)
  values (v_user, p_endpoint, p_p256dh, p_auth, now())
  on conflict (endpoint) do update set
    user_id = excluded.user_id,
    p256dh = excluded.p256dh,
    auth = excluded.auth,
    updated_at = now();
end;
$$;

revoke all on function public.chat_save_push(text, text, text) from public, anon;
grant execute on function public.chat_save_push(text, text, text) to authenticated;
comment on table public.chat_push_subscriptions is 'Endpoints Web Push associados a utilizadores autenticados do marketplace 3W.';
comment on function public.chat_save_push(text, text, text) is 'Guarda/actualiza a subscrição Push do utilizador da sessão actual.';
