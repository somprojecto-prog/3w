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
