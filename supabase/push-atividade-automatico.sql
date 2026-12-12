-- 3W — Push automático para a atividade (gostos e comentários nos vídeos, etc.)
-- Executar UMA vez em Supabase → SQL Editor → Run (depois de notificacoes-atividade.sql).
--
-- Cada vez que é criada uma notificação em user_notifications (mensagens, seguidores,
-- pedidos de amizade, gostos e comentários nos vídeos...), o Supabase chama
-- /api/notificar-atividade na Vercel e o telemóvel recebe o push — mesmo que quem fez
-- a ação feche o site logo a seguir, e mesmo que tu estejas dias sem abrir o site.
-- Os endpoints antigos continuam a funcionar e partilham a reserva push_sent_at,
-- por isso o mesmo aviso nunca chega duas vezes.

create extension if not exists pg_net with schema extensions;

alter table public.user_notifications
  add column if not exists push_sent_at timestamptz;

create or replace function public.push_from_activity() returns trigger
language plpgsql security definer set search_path = public, extensions
as $$
begin
  begin
    perform net.http_post(
      url := 'https://3wstore.vercel.app/api/notificar-atividade',
      headers := jsonb_build_object('Content-Type', 'application/json'),
      body := jsonb_build_object('id', new.id)
    );
  exception when others then
    null; -- nunca impede o gosto/comentário de ser guardado
  end;
  return new;
end;
$$;
revoke all on function public.push_from_activity() from public, anon, authenticated;

drop trigger if exists push_activity_insert on public.user_notifications;
create trigger push_activity_insert after insert on public.user_notifications
  for each row execute function public.push_from_activity();

-- Se o teu site tiver outro endereço, troca 'https://3wstore.vercel.app' acima e volta a executar.
