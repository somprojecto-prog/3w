-- =====================================================================
-- 3W — Visualizações REAIS dos vídeos
-- Corre este ficheiro UMA vez no Supabase → SQL Editor → Run.
--
-- O que muda:
--   • Cada pessoa (conta) ou aparelho conta só UMA vez por vídeo.
--   • Só conta depois de o vídeo tocar de verdade (2 s) — o site trata disso.
--   • O dono do vídeo não conta para si próprio.
--   • O número de visualizações passa a ser a contagem real guardada em
--     public.media_views — ninguém o consegue alterar à mão.
--   • ATENÇÃO: os números antigos (que não eram reais) são recalculados,
--     por isso os vídeos voltam a 0 e sobem só com visualizações verdadeiras.
-- =====================================================================

-- 1) Tabela com cada visualização (1 linha por pessoa/aparelho e por vídeo)
create table if not exists public.media_views (
  kind      text not null check (kind in ('video','product')),
  item_id   text not null,
  viewer    text not null,
  viewed_at timestamptz not null default now(),
  primary key (kind, item_id, viewer)
);
alter table public.media_views enable row level security;
revoke all on public.media_views from anon, authenticated;
grant all on public.media_views to service_role;

alter table public.videos   add column if not exists views integer not null default 0;
alter table public.products add column if not exists views integer not null default 0;

-- 2) Ninguém consegue escrever o número de visualizações à mão
create or replace function public.vistas_reais_proteger()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if coalesce(current_setting('app.contar_vistas', true), '') <> 'on' then
    if tg_op = 'INSERT' then new.views := 0; else new.views := old.views; end if;
  end if;
  return new;
end $$;

drop trigger if exists zzzzz_videos_vistas_reais on public.videos;
create trigger zzzzz_videos_vistas_reais before insert or update on public.videos
  for each row execute function public.vistas_reais_proteger();
drop trigger if exists zzzzz_products_vistas_reais on public.products;
create trigger zzzzz_products_vistas_reais before insert or update on public.products
  for each row execute function public.vistas_reais_proteger();

-- 3) Apaga as versões antigas das funções de contar (contavam sempre +1)
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p
           where p.pronamespace = 'public'::regnamespace
             and p.proname in ('increment_video_views','increment_product_views')
  loop
    execute 'drop function ' || r.sig || ' cascade';
  end loop;
end $$;

-- 4) Regista uma visualização (se for nova) e devolve o total real
create or replace function public.registar_vista(p_kind text, p_id text, p_viewer text)
returns integer language plpgsql security definer set search_path = public
as $$
declare
  v_viewer text;
  v_dono   text;
  v_novo   boolean := false;
  v_total  integer;
begin
  if p_kind not in ('video','product') or p_id is null or length(p_id) > 100 then return 0; end if;

  if auth.uid() is not null then
    v_viewer := 'u:' || auth.uid()::text;
  elsif p_viewer ~ '^[A-Za-z0-9-]{16,64}$' then
    v_viewer := 'd:' || p_viewer;
  end if;

  if p_kind = 'video' then
    select user_id::text into v_dono from public.videos where id::text = p_id;
  else
    select seller_id::text into v_dono from public.products where id::text = p_id;
  end if;
  if not found then return 0; end if;

  if v_viewer is not null and (auth.uid() is null or v_dono is distinct from auth.uid()::text) then
    insert into public.media_views (kind, item_id, viewer) values (p_kind, p_id, v_viewer)
      on conflict do nothing;
    v_novo := found;
  end if;

  select count(*)::integer into v_total from public.media_views where kind = p_kind and item_id = p_id;

  if v_novo then
    perform set_config('app.contar_vistas', 'on', true);
    if p_kind = 'video' then
      update public.videos   set views = v_total where id::text = p_id;
    else
      update public.products set views = v_total where id::text = p_id;
    end if;
    perform set_config('app.contar_vistas', 'off', true);
  end if;

  return v_total;
end $$;
revoke all on function public.registar_vista(text, text, text) from public, anon, authenticated;

-- 5) As funções que o site chama
create or replace function public.increment_video_views(p_id text, p_viewer text default null)
returns integer language sql security definer set search_path = public
as $$ select public.registar_vista('video', p_id, p_viewer); $$;

create or replace function public.increment_product_views(p_id text, p_viewer text default null)
returns integer language sql security definer set search_path = public
as $$ select public.registar_vista('product', p_id, p_viewer); $$;

grant execute on function public.increment_video_views(text, text)   to anon, authenticated;
grant execute on function public.increment_product_views(text, text) to anon, authenticated;

-- 6) Recalcula todos os números com os dados reais
-- (as outras regras das tabelas ficam desligadas só durante este recálculo)
alter table public.videos   disable trigger user;
alter table public.products disable trigger user;
update public.videos v set views = coalesce(
  (select count(*) from public.media_views m where m.kind = 'video' and m.item_id = v.id::text), 0);
update public.products p set views = coalesce(
  (select count(*) from public.media_views m where m.kind = 'product' and m.item_id = p.id::text), 0);
alter table public.videos   enable trigger user;
alter table public.products enable trigger user;

notify pgrst, 'reload schema';
