-- =====================================================================
-- 3W — Limites de armazenamento (poupa o plano grátis do Supabase)
-- Supabase → SQL Editor → cola tudo → Run. Pode repetir sem problema.
-- Se algum bucket tiver outro nome, ajusta a lista em baixo.
-- =====================================================================
update storage.buckets
   set file_size_limit = 10 * 1024 * 1024,                  -- 10 MB por ficheiro
       allowed_mime_types = array['image/webp','image/jpeg','image/png','video/mp4','video/webm','video/quicktime']
 where id in ('status','videos','anuncios');
