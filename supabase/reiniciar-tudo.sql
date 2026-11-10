-- =====================================================================
-- 3W — REINÍCIO TOTAL  (IRREVERSÍVEL)
-- =====================================================================
-- Apaga: todas as contas (Manager + site), perfis, clientes, produtos,
-- vídeos, encomendas, mensagens, status, avaliações, seguidores, etc.
--
-- MANTÉM (configuração do site, não são dados de utilizadores):
--   site_settings (logótipo e definições), categories, payment_methods,
--   blocked_terms, home_sections, anuncios, imagens.
--   -> Para apagar também estes, move o nome da tabela da lista
--      "manter" para a lista "apagar" mais abaixo.
--
-- COMO USAR
--   1. FAZ BACKUP antes (Supabase → Database → Backups).
--   2. Corre PRIMEIRO scripts/reiniciar-ficheiros.mjs (apaga as fotos e
--      vídeos do Storage). Depois corre este ficheiro no SQL Editor.
--   3. Abre manager/signup.html e cria a nova conta de Admin
--      (a primeira conta volta a ser reconhecida como administrador).
-- =====================================================================

do $$
declare
  apagar text[] := array[
    -- atividade / conteúdo de utilizadores
    'status_views','statuses','chat_labels','chat_messages',
    'video_likes','video_comments','videos',
    'product_reviews','home_section_products',
    'order_status_history','order_items','orders',
    'reports','moderation_log','account_notices','push_subscriptions',
    'follows','friendships','testimonials',
    'products',
    -- contas
    'profiles','customers'
  ];
  t text;
  passe int;
  total int;
begin
  -- várias passagens para respeitar dependências entre tabelas
  for passe in 1..6 loop
    foreach t in array apagar loop
      if to_regclass('public.'||t) is not null then
        begin
          execute format('delete from public.%I', t);
        exception when foreign_key_violation then
          null; -- volta a tentar na passagem seguinte
        end;
      end if;
    end loop;
  end loop;

  -- contas de autenticação (Manager e site) — apaga também sessões e identidades
  delete from auth.users;

  -- depois de apagar os utilizadores, garante que nada ficou
  foreach t in array apagar loop
    if to_regclass('public.'||t) is not null then
      execute format('select count(*) from public.%I', t) into total;
      if total > 0 then
        raise warning 'Tabela % ainda tem % registos (verifica dependências)', t, total;
      end if;
    end if;
  end loop;
end $$;

-- Verificação final: tudo deve estar a 0
select 'auth.users' as tabela, count(*) as registos from auth.users
union all select 'profiles',  count(*) from public.profiles  
union all select 'customers', count(*) from public.customers 
union all select 'products',  count(*) from public.products  
union all select 'videos',    count(*) from public.videos    
union all select 'orders',    count(*) from public.orders    ;

-- O Manager deve estar aberto para criar o novo Admin (true = aberto)
select public.manager_signup_open() as signup_manager_aberto;
