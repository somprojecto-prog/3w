-- =====================================================================
-- 3W — Notificações de comunidade e produtos populares
-- Executar uma vez em Supabase → SQL Editor → Run.
-- Migração aditiva: só acrescenta marcas de envio, sem apagar dados.
-- =====================================================================

alter table public.follows
  add column if not exists push_notified_at timestamptz;

alter table public.friendships
  add column if not exists push_notified_at timestamptz;

alter table public.products
  add column if not exists community_push_notified_at timestamptz,
  add column if not exists popular_push_notified_at timestamptz,
  add column if not exists moderation_push_notified_at timestamptz;

alter table public.orders
  add column if not exists manager_push_notified_at timestamptz,
  add column if not exists seller_push_notified_at timestamptz,
  add column if not exists status_notified text;

alter table public.chat_messages
  add column if not exists push_sent_at timestamptz;

alter table public.video_likes
  add column if not exists push_notified_at timestamptz;

alter table public.video_comments
  add column if not exists push_notified_at timestamptz;

alter table public.status_views
  add column if not exists like_push_notified_at timestamptz;

alter table public.customers
  add column if not exists welcome_notified_at timestamptz;

alter table public.product_reviews
  add column if not exists push_sent_at timestamptz,
  add column if not exists seller_push_notified_at timestamptz;

comment on column public.follows.push_notified_at is
  'Marca o envio do push 3W de novo seguidor, para evitar duplicados.';
comment on column public.friendships.push_notified_at is
  'Marca o envio do push 3W de pedido de amizade, para evitar duplicados.';
comment on column public.products.community_push_notified_at is
  'Marca o envio do push de novo produto aprovado aos seguidores.';
comment on column public.products.popular_push_notified_at is
  'Marca o envio único do push ao atingir cinco unidades vendidas.';
comment on column public.products.moderation_push_notified_at is
  'Marca o envio do push de produto pendente aos gestores.';
comment on column public.orders.manager_push_notified_at is
  'Marca o push de nova encomenda à equipa de gestão.';
comment on column public.orders.seller_push_notified_at is
  'Marca o push de nova venda ao vendedor.';
comment on column public.orders.status_notified is
  'Último estado da encomenda já comunicado por push ao cliente.';
comment on column public.chat_messages.push_sent_at is
  'Marca o envio do push para esta mensagem, sem impedir avisos de mensagens seguintes.';
comment on column public.video_likes.push_notified_at is
  'Marca o push deste gosto no vídeo, evitando repetição para o mesmo gosto.';
comment on column public.video_comments.push_notified_at is
  'Marca o push deste comentário no vídeo.';
comment on column public.status_views.like_push_notified_at is
  'Marca o push do gosto neste status para este utilizador.';
comment on column public.customers.welcome_notified_at is
  'Marca o push de nova conta comunicado aos gestores.';
comment on column public.product_reviews.push_sent_at is
  'Marca o push de avaliação comunicado aos gestores.';
comment on column public.product_reviews.seller_push_notified_at is
  'Marca o push da avaliação enviado ao vendedor do produto.';

notify pgrst, 'reload schema';
