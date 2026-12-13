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
  push_sent_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.user_notifications
  add column if not exists push_sent_at timestamptz;
alter table public.chat_messages
  add column if not exists push_sent_at timestamptz;

alter table public.follows add column if not exists push_notified_at timestamptz;
alter table public.friendships add column if not exists push_notified_at timestamptz;
alter table public.video_likes add column if not exists push_notified_at timestamptz;
alter table public.video_comments add column if not exists push_notified_at timestamptz;
alter table public.status_views add column if not exists like_push_notified_at timestamptz;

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
  if p_recipient is null or (p_actor is not null and p_recipient = p_actor) then return; end if;
  if p_actor is not null then
    select coalesce(nullif(full_name,''), nullif(username,''), 'Utilizador 3W'), avatar_url
      into v_name, v_avatar from public.customers where auth_user_id = p_actor limit 1;
  else
    v_name := '3W';
  end if;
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

create or replace function public.activity_from_status_like() returns trigger
language plpgsql security definer set search_path = public
as $$
declare v_owner uuid;
begin
  if new.liked is not true then return new; end if;
  if tg_op = 'UPDATE' and old.liked is not distinct from new.liked then return new; end if;
  select user_id into v_owner from public.statuses where id = new.status_id;
  perform public.notify_activity(v_owner, new.viewer_id, 'status_like', 'Gostou do teu estado',
    'gostou do teu estado.', '/mercado/status.html',
    'status_like:' || new.status_id::text || ':' || new.viewer_id::text);
  return new;
end;
$$;
drop trigger if exists activity_status_like_change on public.status_views;
create trigger activity_status_like_change after insert or update of liked on public.status_views
  for each row execute function public.activity_from_status_like();
revoke all on function public.activity_from_status_like() from public, anon, authenticated;

create or replace function public.activity_from_order_insert() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.seller_id is not null then
    perform public.notify_activity(new.seller_id, new.buyer_id, 'sale', 'Nova venda',
      'fez uma compra na tua loja.', '/mercado/pedidos.html?tab=vendas&o=' || new.id::text,
      'order_sale:' || new.id::text);
  end if;
  return new;
end;
$$;
drop trigger if exists activity_order_sale_insert on public.orders;
create trigger activity_order_sale_insert after insert on public.orders
  for each row execute function public.activity_from_order_insert();
revoke all on function public.activity_from_order_insert() from public, anon, authenticated;

create or replace function public.activity_from_order_status() returns trigger
language plpgsql security definer set search_path = public
as $$
declare v_recipient uuid; v_status text;
begin
  if new.status is not distinct from old.status then return new; end if;
  v_recipient := new.buyer_id;
  if v_recipient is null and new.customer_id is not null then
    select auth_user_id into v_recipient from public.customers where id = new.customer_id limit 1;
  end if;
  v_status := case new.status
    when 'confirmado' then 'foi confirmada.'
    when 'em_preparacao' then 'está em preparação.'
    when 'enviado' then 'foi enviada.'
    when 'entregue' then 'foi entregue.'
    when 'cancelado' then 'foi cancelada.'
    else 'foi atualizada.' end;
  perform public.notify_activity(v_recipient, null, 'order_status', 'Atualização de encomenda',
    'A tua encomenda #' || coalesce(new.order_number::text,new.id::text) || ' ' || v_status,
    '/mercado/pedidos.html?tab=compras&o=' || new.id::text,
    'order_status:' || new.id::text || ':' || coalesce(new.status::text,'null'));
  return new;
end;
$$;
drop trigger if exists activity_order_status_update on public.orders;
create trigger activity_order_status_update after update of status on public.orders
  for each row execute function public.activity_from_order_status();
revoke all on function public.activity_from_order_status() from public, anon, authenticated;

create or replace function public.activity_from_product_review() returns trigger
language plpgsql security definer set search_path = public
as $$
declare v_seller uuid; v_actor uuid; v_name text;
begin
  select seller_id, name into v_seller, v_name from public.products where id::text = new.product_id::text limit 1;
  select auth_user_id into v_actor from public.customers where id = new.customer_id limit 1;
  perform public.notify_activity(v_seller, v_actor, 'product_review', 'Nova avaliação',
    'avaliou ' || coalesce(v_name,'o teu produto') || ' (' || coalesce(new.rating::text,'') || '/5).',
    '/mercado/produto.html?id=' || new.product_id::text,
    'product_review:' || new.id::text);
  return new;
end;
$$;
drop trigger if exists activity_product_review_insert on public.product_reviews;
create trigger activity_product_review_insert after insert on public.product_reviews
  for each row execute function public.activity_from_product_review();
revoke all on function public.activity_from_product_review() from public, anon, authenticated;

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
