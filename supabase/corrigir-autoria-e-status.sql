-- =====================================================================
--  3W Store — CORREÇÃO 1: o autor de um vídeo/produto nunca muda
--             CORREÇÃO 2: só quem te segue vê o teu status
--  Corre este ficheiro UMA vez no Supabase → SQL Editor → Run.
--  Pode ser repetido sem problema.
-- =====================================================================

-- ---------------------------------------------------------------------
-- O PROBLEMA: quando alguém via ou dava gosto num vídeo, a base de dados
-- gravava essa pessoa como "autora" do vídeo. Por isso o nome mudava
-- conforme quem via por último.
-- A SOLUÇÃO: uma regra que corre sempre em último lugar e que:
--   • ao publicar → o autor é sempre quem tem a sessão iniciada;
--   • ao alterar (visualizações, gostos, legenda…) → o autor NUNCA muda;
--   • o @, o nome e a foto vêm sempre da conta do verdadeiro autor.
-- ---------------------------------------------------------------------

create or replace function public.videos_autor_fixo()
returns trigger language plpgsql security definer set search_path = public
as $$
declare c jsonb;
begin
  if tg_op = 'UPDATE' then
    if coalesce(current_setting('app.reparar_autoria', true), '') <> 'on' then
      new.user_id    := old.user_id;
      new.created_at := old.created_at;
    end if;
  elsif auth.uid() is not null then
    new.user_id := auth.uid();
  end if;

  select to_jsonb(cu) into c from public.customers cu where cu.auth_user_id = new.user_id limit 1;
  if c is not null then
    new := jsonb_populate_record(new, jsonb_build_object(
      'seller_username', c->>'username',
      'seller_name',     coalesce(nullif(c->>'full_name', ''), c->>'username'),
      'seller_avatar',   c->>'avatar_url'));
  end if;
  return new;
end $$;

-- "zzzz_" garante que corre DEPOIS de qualquer outra regra antiga
drop trigger if exists zzzz_videos_autor_fixo on public.videos;
create trigger zzzz_videos_autor_fixo before insert or update on public.videos
  for each row execute function public.videos_autor_fixo();


create or replace function public.products_vendedor_fixo()
returns trigger language plpgsql security definer set search_path = public
as $$
declare c jsonb;
begin
  if tg_op = 'UPDATE' then
    if coalesce(current_setting('app.reparar_autoria', true), '') <> 'on' then
      new.seller_id := old.seller_id;
    end if;
  elsif auth.uid() is not null and new.seller_id is not null then
    new.seller_id := auth.uid();
  end if;

  if new.seller_id is not null then
    select to_jsonb(cu) into c from public.customers cu where cu.auth_user_id = new.seller_id limit 1;
    if c is not null then
      new := jsonb_populate_record(new, jsonb_build_object(
        'seller_username', c->>'username',
        'seller_name',     coalesce(nullif(c->>'full_name', ''), c->>'username'),
        'seller_avatar',   c->>'avatar_url'));
    end if;
  end if;
  return new;
end $$;

drop trigger if exists zzzz_products_vendedor_fixo on public.products;
create trigger zzzz_products_vendedor_fixo before insert or update on public.products
  for each row execute function public.products_vendedor_fixo();


-- ---------------------------------------------------------------------
-- REPARAR o que já ficou trocado.
-- O verdadeiro autor é quem ENVIOU o ficheiro do vídeo/foto
-- (o Supabase guarda isso em cada ficheiro).
-- ---------------------------------------------------------------------
-- Durante a reparação só corre a nossa regra (as antigas ficam paradas)
alter table public.videos   disable trigger user;
alter table public.products disable trigger user;
alter table public.videos   enable trigger zzzz_videos_autor_fixo;
alter table public.products enable trigger zzzz_products_vendedor_fixo;
select set_config('app.reparar_autoria', 'on', false);

with donos as (
  select o.bucket_id || '/' || o.name as caminho,
         coalesce(to_jsonb(o)->>'owner_id', to_jsonb(o)->>'owner') as dono
    from storage.objects o
)
update public.videos v
   set user_id = d.dono::uuid
  from donos d
 where d.dono ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   and substring(split_part(v.video_url, '?', 1) from '/object/public/(.*)$') = d.caminho
   and v.user_id is distinct from d.dono::uuid
   and exists (select 1 from auth.users u where u.id = d.dono::uuid);

with donos as (
  select o.bucket_id || '/' || o.name as caminho,
         coalesce(to_jsonb(o)->>'owner_id', to_jsonb(o)->>'owner') as dono
    from storage.objects o
)
update public.products p
   set seller_id = d.dono::uuid
  from donos d
 where p.seller_id is not null
   and d.dono ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   and substring(split_part(p.image_url, '?', 1) from '/object/public/(.*)$') = d.caminho
   and p.seller_id is distinct from d.dono::uuid
   and exists (select 1 from public.customers cu where cu.auth_user_id = d.dono::uuid);

-- Atualiza o @, o nome e a foto de todos com os dados do verdadeiro autor
update public.videos   set user_id   = user_id;
update public.products set seller_id = seller_id where seller_id is not null;

select set_config('app.reparar_autoria', 'off', false);
alter table public.videos   enable trigger user;
alter table public.products enable trigger user;


-- ---------------------------------------------------------------------
-- CORREÇÃO 2: STATUS — só quem te segue pode ver o teu status
--   • "Os meus seguidores" → quem te segue
--   • "Só amigos"          → quem te segue E é teu amigo
--   • Tu vês sempre os teus.
-- ---------------------------------------------------------------------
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

-- Só se pode marcar "vi" / dar gosto num status que se pode ver
drop policy if exists "registar que vi" on public.status_views;
create policy "registar que vi" on public.status_views
  for insert to authenticated
  with check (viewer_id = auth.uid()
              and exists (select 1 from public.statuses s where s.id = status_id));
