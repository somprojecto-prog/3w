-- 3W — Push automático quando uma notificação persistente é criada.
-- Executar DEPOIS de notificacoes-atividade.sql.
-- Antes, guardar o mesmo segredo aleatório na Vercel (PUSH_WEBHOOK_SECRET)
-- e no Supabase Vault com o nome 3w_push_webhook_secret. Não inserir o valor
-- do segredo neste ficheiro nem no repositório.

create schema if not exists extensions;
create extension if not exists pg_net with schema extensions;

alter table public.user_notifications
  add column if not exists push_sent_at timestamptz;

create or replace function public.push_from_activity() returns trigger
language plpgsql security definer set search_path = public, extensions, vault
as $$
declare
  v_secret text;
begin
  begin
    select decrypted_secret into v_secret
    from vault.decrypted_secrets
    where name = '3w_push_webhook_secret'
    limit 1;

    if v_secret is null or length(v_secret) < 32 then
      raise warning '3W Push: configura o segredo 3w_push_webhook_secret no Supabase Vault.';
      return new;
    end if;

    perform net.http_post(
      url := 'https://3wstore.vercel.app/api/notificar-atividade',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || v_secret
      ),
      body := jsonb_build_object('id', new.id)
    );
  exception when others then
    -- A operação original nunca é anulada por Vault ou por uma falha do Push.
    raise warning '3W Push: Vault ou chamada HTTP indisponível; atividade guardada sem push.';
    return new;
  end;
  return new;
end;
$$;
revoke all on function public.push_from_activity() from public, anon, authenticated;

drop trigger if exists push_activity_insert on public.user_notifications;
create trigger push_activity_insert
after insert on public.user_notifications
for each row execute function public.push_from_activity();

-- Se o site mudar de domínio, actualiza o URL acima antes de executar.
