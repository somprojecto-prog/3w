-- 3W — Centro de atividade (histórico de notificações estilo rede social)
-- Executar uma vez em Supabase → SQL Editor → Run.
-- Cria notificações persistentes para seguidores, pedidos de amizade,
-- gostos/comentários em vídeos e mensagens. Não substitui os pushes existentes.

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text not null default 'Utilizador 3W',
  actor_avatar text,
  kind text not null,
  title text not null,
  body text not null default '',
  target_url text not null default '/mercado/index.html',
  event_key text not null unique,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists user_notifications_recipient_created_idx
  on public.user_notifications (recipient_id, created_at desc);
create index if not exists user_notifications_unread_idx
  on public.user_notifications (recipient_id, created_at desc) where read_at is null;

alter table public.user_notifications enable row level security;
drop policy if exists "atividade: ver as minhas" on public.user_notifications;
create policy "atividade: ver as minhas" on public.user_notifications
  for select to authenticated using (recipient_id = auth.uid());
drop policy if exists "atividade: marcar as minhas" on public.user_notifications;
create policy "atividade: marcar as minhas" on public.user_notifications
  for update to authenticated using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());
revoke all on public.user_notifications from anon, authenticated;
grant select on public.user_notifications to authenticated;
grant update (read_at) on public.user_notifications to authenticated;

create or replace function public.notify_activity(
  p_recipient uuid, p_actor uuid, p_kind text, p_title text,
  p_body text, p_url text, p_event_key text
) returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_name text := 'Utilizador 3W';
  v_avatar text;
begin
  if p_recipient is null or p_actor is null or p_recipient = p_actor then return; end if;
  select coalesce(nullif(full_name,''), nullif(username,''), 'Utilizador 3W'), avatar_url
    into v_name, v_avatar from public.customers where auth_user_id = p_actor limit 1;
  insert into public.user_notifications
    (recipient_id, actor_id, actor_name, actor_avatar, kind, title, body, target_url, event_key)
  values
    (p_recipient, p_actor, coalesce(v_name,'Utilizador 3W'), v_avatar,
     p_kind, p_title, coalesce(p_body,''), coalesce(p_url,'/mercado/index.html'), p_event_key)
  on conflict (event_key) do nothing;
end;
$$;
revoke all on function public.notify_activity(uuid,uuid,text,text,text,text,text) from public, anon, authenticated;

create or replace function public.activity_from_follow() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  perform public.notify_activity(new.following_id, new.follower_id, 'follow',
    'Novo seguidor', 'começou a seguir-te.', '/mercado/perfil.html',
    'follow:' || new.follower_id::text || ':' || new.following_id::text);
  return new;
end;
$$;
drop trigger if exists activity_follow_insert on public.follows;
create trigger activity_follow_insert after insert on public.follows
  for each row execute function public.activity_from_follow();
revoke all on function public.activity_from_follow() from public, anon, authenticated;

create or replace function public.activity_from_friendship() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.status = 'pending' and (tg_op = 'INSERT' or (tg_op = 'UPDATE' and old.status is distinct from new.status)) then
    perform public.notify_activity(new.addressee_id, new.requester_id, 'friend_request',
      'Pedido de amizade', 'enviou-te um pedido de amizade.', '/mercado/perfil.html',
      'friendship:' || new.requester_id::text || ':' || new.addressee_id::text);
  end if;
  return new;
end;
$$;
drop trigger if exists activity_friendship_change on public.friendships;
create trigger activity_friendship_change after insert or update of status on public.friendships
  for each row execute function public.activity_from_friendship();
revoke all on function public.activity_from_friendship() from public, anon, authenticated;

create or replace function public.activity_from_video_like() returns trigger
language plpgsql security definer set search_path = public
as $$
declare v_owner uuid;
begin
  select user_id into v_owner from public.videos where id = new.video_id;
  perform public.notify_activity(v_owner, new.user_id, 'video_like', 'Gostaram do teu vídeo',
    'gostou do teu vídeo.', '/mercado/videos.html?v=' || new.video_id::text,
    'video_like:' || new.video_id::text || ':' || new.user_id::text);
  return new;
end;
$$;
drop trigger if exists activity_video_like_insert on public.video_likes;
create trigger activity_video_like_insert after insert on public.video_likes
  for each row execute function public.activity_from_video_like();
revoke all on function public.activity_from_video_like() from public, anon, authenticated;

create or replace function public.activity_from_video_comment() returns trigger
language plpgsql security definer set search_path = public
as $$
declare v_owner uuid;
begin
  select user_id into v_owner from public.videos where id = new.video_id;
  perform public.notify_activity(v_owner, new.user_id, 'video_comment', 'Novo comentário',
    left(new.body, 160), '/mercado/videos.html?v=' || new.video_id::text || '&c=1',
    'video_comment:' || new.id::text);
  return new;
end;
$$;
drop trigger if exists activity_video_comment_insert on public.video_comments;
create trigger activity_video_comment_insert after insert on public.video_comments
  for each row execute function public.activity_from_video_comment();
revoke all on function public.activity_from_video_comment() from public, anon, authenticated;

create or replace function public.activity_from_message() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  perform public.notify_activity(new.receiver_id, new.sender_id, 'message', 'Nova mensagem',
    left(coalesce(new.body,''), 160),
    '/mercado/mensagens.html?com=' || new.sender_id::text,
    'message:' || new.id::text);
  return new;
end;
$$;
drop trigger if exists activity_chat_message_insert on public.chat_messages;
create trigger activity_chat_message_insert after insert on public.chat_messages
  for each row execute function public.activity_from_message();
revoke all on function public.activity_from_message() from public, anon, authenticated;

-- Permite receber INSERTs em tempo real pela página Atividade.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_notifications'
  ) then
    alter publication supabase_realtime add table public.user_notifications;
  end if;
exception when undefined_object then
  raise notice 'Publicação supabase_realtime indisponível; ativa Realtime para user_notifications no Dashboard.';
end $$;

notify pgrst, 'reload schema';
