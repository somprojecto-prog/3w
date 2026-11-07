-- =====================================================================
-- 3W Store — MERCADO (clientes vendem) + PERFIL estilo Instagram
-- Corre este ficheiro inteiro uma vez no Supabase → SQL Editor → Run.
-- É seguro correr mais do que uma vez.
-- =====================================================================

-- 0) Quem é Admin/Gestor (usa a mesma tabela `profiles` do painel)
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p
                 where p.id = auth.uid() and p.role in ('admin','gestor'));
$$;

-- 1) Produtos: dados do vendedor, visualizações e vídeo
alter table public.products add column if not exists seller_id        uuid references auth.users(id) on delete set null;
alter table public.products add column if not exists seller_name      text;
alter table public.products add column if not exists seller_username  text;
alter table public.products add column if not exists seller_avatar    text;
alter table public.products add column if not exists views            integer not null default 0;
alter table public.products add column if not exists video_url        text;
create index if not exists products_seller_idx on public.products (seller_id, created_at desc);

-- 2) Clientes: campos do perfil (bio, categoria, nota, banners)
alter table public.customers add column if not exists bio            text;
alter table public.customers add column if not exists category_label text;
alter table public.customers add column if not exists note           text;
alter table public.customers add column if not exists note_at        timestamptz;
alter table public.customers add column if not exists links          jsonb not null default '[]'::jsonb;

-- 3) Seguidores (como no Instagram — separado dos "amigos")
create table if not exists public.follows (
  follower_id  uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
alter table public.follows enable row level security;
drop policy if exists follows_select on public.follows;
drop policy if exists follows_insert on public.follows;
drop policy if exists follows_delete on public.follows;
create policy follows_select on public.follows for select using (true);
create policy follows_insert on public.follows for insert to authenticated with check (follower_id = auth.uid());
create policy follows_delete on public.follows for delete to authenticated using (follower_id = auth.uid());

-- 4) Republicações (separador "repost" do perfil) — o tipo do id acompanha o de products.id
do $$
declare t text;
begin
  select format_type(a.atttypid, a.atttypmod) into t
  from pg_attribute a where a.attrelid = 'public.products'::regclass and a.attname = 'id';
  execute format($f$
    create table if not exists public.product_reposts (
      user_id    uuid not null references auth.users(id) on delete cascade,
      product_id %s   not null references public.products(id) on delete cascade,
      created_at timestamptz not null default now(),
      primary key (user_id, product_id)
    )$f$, t);
end $$;
alter table public.product_reposts enable row level security;
drop policy if exists reposts_select on public.product_reposts;
drop policy if exists reposts_insert on public.product_reposts;
drop policy if exists reposts_delete on public.product_reposts;
create policy reposts_select on public.product_reposts for select using (true);
create policy reposts_insert on public.product_reposts for insert to authenticated with check (user_id = auth.uid());
create policy reposts_delete on public.product_reposts for delete to authenticated using (user_id = auth.uid());

-- 5) Permissões: o cliente gere SÓ os produtos dele
drop policy if exists sellers_select_own on public.products;
drop policy if exists sellers_insert_own on public.products;
drop policy if exists sellers_update_own on public.products;
drop policy if exists sellers_delete_own on public.products;
create policy sellers_select_own on public.products for select to authenticated using (seller_id = auth.uid());
create policy sellers_insert_own on public.products for insert to authenticated with check (seller_id = auth.uid());
create policy sellers_update_own on public.products for update to authenticated using (seller_id = auth.uid()) with check (seller_id = auth.uid());
create policy sellers_delete_own on public.products for delete to authenticated using (seller_id = auth.uid());

-- 6) Regras automáticas ao guardar um produto
--    - cliente: o vendedor é sempre ele próprio; não pode pôr "destaque"
--    - nome/@/foto do vendedor copiados do perfil (os cartões não precisam de ler `customers`)
create or replace function public.products_seller_fill() returns trigger
language plpgsql security definer set search_path = public as $$
declare c record;
begin
  if not public.is_staff() and auth.uid() is not null then
    new.seller_id := auth.uid();
    new.featured  := false;
    if tg_op = 'UPDATE' then
      new.views := old.views;
    end if;
  end if;
  if new.seller_id is not null and (tg_op = 'INSERT' or new.seller_id is distinct from old.seller_id) then
    select full_name, username, avatar_url into c from public.customers where auth_user_id = new.seller_id limit 1;
    new.seller_name     := c.full_name;
    new.seller_username := c.username;
    new.seller_avatar   := c.avatar_url;
  end if;
  return new;
end $$;
drop trigger if exists trg_products_seller_fill on public.products;
create trigger trg_products_seller_fill before insert or update on public.products
  for each row execute function public.products_seller_fill();

-- Quando o cliente muda nome/@/foto, os anúncios dele acompanham
create or replace function public.customers_sync_products() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.auth_user_id is not null and
     (new.full_name is distinct from old.full_name or new.username is distinct from old.username or new.avatar_url is distinct from old.avatar_url) then
    update public.products set seller_name = new.full_name, seller_username = new.username, seller_avatar = new.avatar_url
    where seller_id = new.auth_user_id;
  end if;
  return new;
end $$;
drop trigger if exists trg_customers_sync_products on public.customers;
create trigger trg_customers_sync_products after update on public.customers
  for each row execute function public.customers_sync_products();

-- 7) Perfil público (só dados seguros: nunca email, telefone nem morada)
create or replace function public.public_profile(p_username text default null, p_user uuid default null)
returns json language plpgsql stable security definer set search_path = public as $$
declare c record; r json;
begin
  select * into c from public.customers
   where (p_user is not null and auth_user_id = p_user)
      or (p_user is null and lower(username) = lower(coalesce(p_username,'')))
   limit 1;
  if not found then return null; end if;
  select json_build_object(
    'user_id',        c.auth_user_id,
    'full_name',      c.full_name,
    'username',       c.username,
    'avatar_url',     c.avatar_url,
    'bio',            c.bio,
    'category_label', c.category_label,
    'note',           case when c.note_at > now() - interval '24 hours' then c.note else null end,
    'links',          coalesce(c.links, '[]'::jsonb),
    'created_at',     c.created_at,
    'posts',     (select count(*) from public.products p where p.seller_id = c.auth_user_id and p.active),
    'followers', (select count(*) from public.follows f where f.following_id = c.auth_user_id),
    'following', (select count(*) from public.follows f where f.follower_id  = c.auth_user_id)
  ) into r;
  return r;
end $$;
grant execute on function public.public_profile(text, uuid) to anon, authenticated;

-- Seguidores / a seguir (lista com nome, @ e foto)
create or replace function public.profile_follow_list(p_user uuid, p_kind text)
returns table (user_id uuid, full_name text, username text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select c.auth_user_id, c.full_name, c.username, c.avatar_url
  from public.follows f
  join public.customers c on c.auth_user_id = (case when p_kind = 'followers' then f.follower_id else f.following_id end)
  where (case when p_kind = 'followers' then f.following_id else f.follower_id end) = p_user
  order by f.created_at desc limit 200;
$$;
grant execute on function public.profile_follow_list(uuid, text) to anon, authenticated;

-- Contar visualizações de um anúncio (aceita qualquer tipo de id)
create or replace function public.increment_product_views(p_id text) returns void
language sql security definer set search_path = public as $$
  update public.products set views = views + 1 where id::text = p_id;
$$;
grant execute on function public.increment_product_views(text) to anon, authenticated;

-- 8) Fotos e vídeos dos anúncios (pasta = id do vendedor)
insert into storage.buckets (id, name, public, file_size_limit)
values ('anuncios', 'anuncios', true, 52428800)
on conflict (id) do nothing;
drop policy if exists anuncios_read   on storage.objects;
drop policy if exists anuncios_insert on storage.objects;
drop policy if exists anuncios_delete on storage.objects;
create policy anuncios_read   on storage.objects for select using (bucket_id = 'anuncios');
create policy anuncios_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'anuncios' and (storage.foldername(name))[1] = auth.uid()::text);
create policy anuncios_delete on storage.objects for delete to authenticated
  using (bucket_id = 'anuncios' and (storage.foldername(name))[1] = auth.uid()::text);
