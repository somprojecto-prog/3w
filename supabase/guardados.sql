-- 3W — Vídeos guardados (página "Guardados" e botão "Guarda" no feed)
-- Corre isto UMA vez no Supabase: SQL Editor > New query > colar > Run.
-- É seguro correr mais do que uma vez.

create table if not exists public.video_saves (
  user_id    uuid not null references auth.users(id) on delete cascade,
  video_id   uuid not null references public.videos(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, video_id)
);

create index if not exists video_saves_user_idx on public.video_saves (user_id, created_at desc);

alter table public.video_saves enable row level security;

-- Cada pessoa só vê, guarda e remove os seus próprios guardados
drop policy if exists "guardados: ver os meus" on public.video_saves;
create policy "guardados: ver os meus" on public.video_saves
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "guardados: guardar" on public.video_saves;
create policy "guardados: guardar" on public.video_saves
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "guardados: remover" on public.video_saves;
create policy "guardados: remover" on public.video_saves
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, delete on public.video_saves to authenticated;
