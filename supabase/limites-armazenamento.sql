-- =====================================================================
-- 3W — Limites de armazenamento (vídeos e status ficam no Supabase)
-- Supabase → SQL Editor → cola tudo → Run. Pode repetir sem problema.
--   • Vídeos: até 1 minuto  → máx. 20 MB por ficheiro
--   • Status: até 30 segundos → máx. 10 MB por ficheiro
--   • Anúncios: máx. 10 MB por ficheiro
-- (a gravação dentro da app ajusta a qualidade sozinha para caber)
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('videos', 'videos', true), ('status', 'status', true)
on conflict (id) do update set public = true;

update storage.buckets
   set file_size_limit = case id when 'videos' then 20 else 10 end * 1024 * 1024,
       allowed_mime_types = array['image/webp','image/jpeg','image/png','video/mp4','video/webm','video/quicktime','video/x-m4v']
 where id in ('status','videos','anuncios');

-- Cada pessoa só pode enviar para a sua própria pasta (<id da conta>/ficheiro)
drop policy if exists "enviar os meus videos" on storage.objects;
create policy "enviar os meus videos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "enviar o meu status" on storage.objects;
create policy "enviar o meu status" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'status' and (storage.foldername(name))[1] = auth.uid()::text);
