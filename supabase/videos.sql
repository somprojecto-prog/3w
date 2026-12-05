-- =====================================================================
--  3W Store — VÍDEOS: cria tudo o que a página de vídeos precisa
--  Corre este ficheiro UMA vez no Supabase → SQL Editor → Run.
--  Pode ser repetido sem problema (não apaga nada).
--
--  Cria: videos, video_likes, video_comments, follows,
--        a função video_counts, as regras de acesso (RLS) e os contadores.
--  Também junta a coluna video_url aos produtos (vídeo do produto).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0) Vídeo dentro dos produtos (a página de vídeos também mostra produtos com vídeo)
-- ---------------------------------------------------------------------
alter table public.products add column if not exists video_url text;

-- ---------------------------------------------------------------------
-- 1) Tabelas
-- ---------------------------------------------------------------------
create table if not exists public.videos (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  video_url        text not null,
  poster_url       text,
  caption          text,
  product_id       text,
  duration         numeric,
  visibility       text not null default 'public',
  comments_enabled boolean not null default true,
  hidden           boolean not null default false,
  likes            integer not null default 0,
  views            integer not null default 0,
  comments_count   integer not null default 0,
  seller_username  text,
  seller_name      text,
  seller_avatar    text,
  created_at       timestamptz not null default now()
);
-- (se a tabela já existia, garante as colunas)
alter table public.videos add column if not exists poster_url text;
alter table public.videos add column if not exists caption text;
alter table public.videos add column if not exists product_id text;
alter table public.videos add column if not exists duration numeric;
alter table public.videos add column if not exists visibility text not null default 'public';
alter table public.videos add column if not exists comments_enabled boolean not null default true;
alter table public.videos add column if not exists hidden boolean not null default false;
alter table public.videos add column if not exists likes integer not null default 0;
alter table public.videos add column if not exists views integer not null default 0;
alter table public.videos add column if not exists comments_count integer not null default 0;
alter table public.videos add column if not exists seller_username text;
alter table public.videos add column if not exists seller_name text;
alter table public.videos add column if not exists seller_avatar text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'videos_visibility_check') then
    alter table public.videos add constraint videos_visibility_check
      check (visibility in ('public','followers','private'));
  end if;
end $$;

create index if not exists videos_created_idx on public.videos (created_at desc);
create index if not exists videos_user_idx    on public.videos (user_id);

create table if not exists public.video_likes (
  video_id   uuid not null references public.videos(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (video_id, user_id)
);

create table if not exists public.video_comments (
  id              uuid primary key default gen_random_uuid(),
  video_id        uuid not null references public.videos(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  body            text not null check (char_length(body) between 1 and 500),
  author_username text,
  author_name     text,
  author_avatar   text,
  created_at      timestamptz not null default now()
);
alter table public.video_comments add column if not exists author_username text;
alter table public.video_comments add column if not exists author_name text;
alter table public.video_comments add column if not exists author_avatar text;
create index if not exists video_comments_video_idx on public.video_comments (video_id, created_at desc);

create table if not exists public.follows (
  follower_id  uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

-- ---------------------------------------------------------------------
-- 2) Segurança (RLS): cada pessoa só mexe no que é seu
-- ---------------------------------------------------------------------
alter table public.videos         enable row level security;
alter table public.video_likes    enable row level security;
alter table public.video_comments enable row level security;
alter table public.follows        enable row level security;

-- VÍDEOS
drop policy if exists "videos: ver" on public.videos;
create policy "videos: ver" on public.videos
  for select to anon, authenticated
  using (
    user_id = auth.uid()
    or (not hidden and (
          visibility = 'public'
          or (visibility = 'followers' and exists (
                select 1 from public.follows f
                where f.follower_id = auth.uid() and f.following_id = videos.user_id))
       ))
  );

drop policy if exists "videos: publicar" on public.videos;
create policy "videos: publicar" on public.videos
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "videos: editar os meus" on public.videos;
create policy "videos: editar os meus" on public.videos
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "videos: apagar os meus" on public.videos;
create policy "videos: apagar os meus" on public.videos
  for delete to authenticated
  using (user_id = auth.uid());

-- GOSTOS
drop policy if exists "gostos: ver" on public.video_likes;
create policy "gostos: ver" on public.video_likes
  for select to anon, authenticated using (true);

drop policy if exists "gostos: dar" on public.video_likes;
create policy "gostos: dar" on public.video_likes
  for insert to authenticated
  with check (user_id = auth.uid()
              and exists (select 1 from public.videos v where v.id = video_id));

drop policy if exists "gostos: tirar" on public.video_likes;
create policy "gostos: tirar" on public.video_likes
  for delete to authenticated using (user_id = auth.uid());

-- COMENTÁRIOS (só se vê/comenta o que se pode ver)
drop policy if exists "comentarios: ver" on public.video_comments;
create policy "comentarios: ver" on public.video_comments
  for select to anon, authenticated
  using (exists (select 1 from public.videos v where v.id = video_id));

drop policy if exists "comentarios: escrever" on public.video_comments;
create policy "comentarios: escrever" on public.video_comments
  for insert to authenticated
  with check (user_id = auth.uid()
              and exists (select 1 from public.videos v
                          where v.id = video_id and v.comments_enabled));

drop policy if exists "comentarios: apagar" on public.video_comments;
create policy "comentarios: apagar" on public.video_comments
  for delete to authenticated
  using (user_id = auth.uid()
         or exists (select 1 from public.videos v where v.id = video_id and v.user_id = auth.uid()));

-- SEGUIR
drop policy if exists "seguir: ver" on public.follows;
create policy "seguir: ver" on public.follows
  for select to authenticated using (true);

drop policy if exists "seguir: seguir" on public.follows;
create policy "seguir: seguir" on public.follows
  for insert to authenticated with check (follower_id = auth.uid());

drop policy if exists "seguir: deixar de seguir" on public.follows;
create policy "seguir: deixar de seguir" on public.follows
  for delete to authenticated using (follower_id = auth.uid());

grant select                         on public.videos, public.video_likes, public.video_comments to anon;
grant select, insert, update, delete on public.videos, public.video_likes, public.video_comments, public.follows to authenticated;

-- ---------------------------------------------------------------------
-- 3) Nome e foto do autor do comentário (vêm sempre da conta verdadeira)
-- ---------------------------------------------------------------------
create or replace function public.comentario_autor()
returns trigger language plpgsql security definer set search_path = public
as $$
declare c jsonb;
begin
  new.user_id := coalesce(auth.uid(), new.user_id);
  select to_jsonb(cu) into c from public.customers cu where cu.auth_user_id = new.user_id limit 1;
  if c is not null then
    new.author_username := c->>'username';
    new.author_name     := coalesce(nullif(c->>'full_name', ''), c->>'username');
    new.author_avatar   := c->>'avatar_url';
  end if;
  return new;
end $$;

drop trigger if exists comentario_autor_trg on public.video_comments;
create trigger comentario_autor_trg before insert on public.video_comments
  for each row execute function public.comentario_autor();

-- ---------------------------------------------------------------------
-- 4) Contadores de gostos e comentários
-- ---------------------------------------------------------------------
create or replace function public.contar_gostos()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    update public.videos set likes = (select count(*) from public.video_likes where video_id = old.video_id) where id = old.video_id;
  else
    update public.videos set likes = (select count(*) from public.video_likes where video_id = new.video_id) where id = new.video_id;
  end if;
  return null;
end $$;

drop trigger if exists contar_gostos_trg on public.video_likes;
create trigger contar_gostos_trg after insert or delete on public.video_likes
  for each row execute function public.contar_gostos();

create or replace function public.contar_comentarios()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    update public.videos set comments_count = (select count(*) from public.video_comments where video_id = old.video_id) where id = old.video_id;
  else
    update public.videos set comments_count = (select count(*) from public.video_comments where video_id = new.video_id) where id = new.video_id;
  end if;
  return null;
end $$;

drop trigger if exists contar_comentarios_trg on public.video_comments;
create trigger contar_comentarios_trg after insert or delete on public.video_comments
  for each row execute function public.contar_comentarios();

-- ---------------------------------------------------------------------
-- 5) video_counts: gostos e comentários certos, calculados no servidor
-- ---------------------------------------------------------------------
drop function if exists public.video_counts(text[]);
create function public.video_counts(p_ids text[])
returns table (video_id text, likes integer, comments integer)
language sql stable security definer set search_path = public
as $$
  select v.id::text,
         (select count(*)::int from public.video_likes l    where l.video_id = v.id),
         (select count(*)::int from public.video_comments c where c.video_id = v.id)
  from public.videos v
  where v.id::text = any (p_ids)
    and (v.user_id = auth.uid()
         or (not v.hidden and (v.visibility = 'public'
              or (v.visibility = 'followers' and exists (
                    select 1 from public.follows f
                    where f.follower_id = auth.uid() and f.following_id = v.user_id)))));
$$;
grant execute on function public.video_counts(text[]) to anon, authenticated;

-- Avisa a API do Supabase de que há tabelas novas (sem isto pode demorar a vê-las)
notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------
-- 6) Verificação: devia mostrar 4 tabelas com RLS ligado (true)
-- ---------------------------------------------------------------------
select tablename, rowsecurity
from pg_tables
where schemaname = 'public' and tablename in ('videos','video_likes','video_comments','follows')
order by tablename;
