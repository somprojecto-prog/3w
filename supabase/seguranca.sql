-- =====================================================================
-- 3W — Auditoria de segurança (SÓ LEITURA: não altera nada)
-- Supabase → SQL Editor → cola tudo → Run. Mostra 4 tabelas de resultados.
-- Envia-me os resultados e eu digo o que corrigir.
-- =====================================================================

-- 1) Tabelas SEM RLS (qualquer pessoa com a chave pública pode ler/escrever). Devia vir vazio.
select schemaname, tablename
from pg_tables
where schemaname = 'public' and not rowsecurity
order by tablename;

-- 2) Políticas abertas a toda a gente (using true / with check true)
select tablename, policyname, cmd, roles, qual as using_, with_check
from pg_policies
where schemaname in ('public','storage')
  and (qual = 'true' or with_check = 'true')
order by tablename, policyname;

-- 3) Buckets públicos e limites de tamanho/tipo
select id, public, file_size_limit/1048576 as limite_mb, allowed_mime_types
from storage.buckets order by id;

-- 4) Funções que a chave pública (anon) pode executar
select p.proname as funcao, p.prosecdef as security_definer
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and has_function_privilege('anon', p.oid, 'execute')
order by p.proname;
