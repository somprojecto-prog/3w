-- 3W — reserva independente para tentativas de Push de mensagens.
-- `push_sent_at` só é preenchido depois de o serviço Push aceitar o envio.
-- `push_claimed_at` impede chamadas concorrentes e permite repetir falhas.
alter table public.chat_messages
  add column if not exists push_claimed_at timestamptz;

create index if not exists chat_messages_push_claimed_idx
  on public.chat_messages (push_claimed_at)
  where push_claimed_at is not null;

comment on column public.chat_messages.push_claimed_at is
  'Reserva temporária de envio Web Push; libertada em caso de falha.';
