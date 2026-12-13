# Notificações Push 3W — instalação, toque e limites

## O que fica disponível

- A página [Atividade](/mercado/notificacoes.html) reúne o histórico, o contador de não lidas e as opções para ativar e testar notificações.
- O Push é enviado a partir do servidor quando se cria uma atividade, sem depender de o dispositivo de quem fez a ação continuar com o site aberto.
- O serviço recebe um TTL de até 28 dias para tentar entregar cada Push. Isto é um pedido de retenção ao serviço, não uma garantia de entrega: o serviço, o navegador, a subscrição e o dispositivo podem encurtar ou impedir a entrega.
- Com uma página 3W visível, o utilizador pode escolher um toque próprio do site. Em segundo plano ou com o site fechado, o som é o definido pelo sistema operativo/navegador; a página Web não pode impor um ficheiro de som.

## Pré-requisitos Supabase

1. Executar `supabase/push-notifications-marketplace.sql` se ainda não tiver sido executado. Este script cria/garante `chat_push_subscriptions`, a RPC `chat_save_push` e as políticas necessárias.
2. Executar `supabase/notificacoes-atividade.sql` para criar o histórico, as políticas RLS e os gatilhos dos eventos.
3. Guardar um segredo aleatório forte (pelo menos 32 caracteres) no Supabase Vault, com o nome exacto `3w_push_webhook_secret`. Pode usar a interface Vault ou, substituindo o marcador pelo segredo gerado localmente, executar:

   ```sql
   select vault.create_secret('SUBSTITUIR_PELO_SEGREDO_ALEATORIO', '3w_push_webhook_secret', 'Autenticação do webhook Push 3W');
   ```

4. Depois de guardar o segredo no Vault, executar `supabase/push-atividade-automatico.sql`. O webhook lê o segredo do Vault e envia-o por HTTPS; o endpoint recusa pedidos sem o cabeçalho autenticado.

Não guardes o segredo no código, no ZIP, no Git ou em páginas públicas. Se já existir um segredo Vault com esse nome, actualiza-o em vez de criar vários registos com o mesmo nome.

## Configuração Vercel

Adicionar `PUSH_WEBHOOK_SECRET` nas Environment Variables da Vercel com exactamente o mesmo valor guardado no Vault. Manter também as variáveis existentes `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`. Publicar as alterações e confirmar que a função `api/notificar-atividade.js` está implantada.

O `pg_net` tem de estar disponível no projecto Supabase para a chamada assíncrona do gatilho. A migração tenta activar a extensão se ainda não estiver instalada.

## Teste no dispositivo

1. Iniciar sessão no 3W e abrir `/mercado/notificacoes.html`.
2. Tocar em **Ativar notificações** e aceitar a permissão do navegador.
3. Tocar em **Enviar teste** e confirmar que o aviso aparece.
4. Escolher um toque e usar o botão de pré-visualização. O toque escolhido funciona quando uma página do 3W está visível.
5. Para verificar a recepção sem abrir o site, fechar o 3W e testar num dispositivo com Push permitido e ligação à Internet.

A pessoa precisa de ter subscrição válida e permissão concedida. Em iPhone/iPad, Web Push requer iOS/iPadOS 16.4 ou superior e o 3W adicionado ao ecrã principal e aberto pelo ícone. Modo Não Incomodar, canais de notificação, volume, poupança de bateria, estado da rede, serviço Push e definições do fabricante podem atrasar ou impedir o aviso.

## Retenção: 28 dias, não uma promessa

`TTL: 2419200` são 2 419 200 segundos (28 dias), o máximo que o Firebase Cloud Messaging documenta para Android e Web. Um serviço Push pode reter por menos tempo, e a aceitação do pedido não confirma que o dispositivo recebeu o aviso. A documentação oficial explica os limites em [Firebase Cloud Messaging — lifespan](https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan) e o protocolo Web Push em [RFC 8030, secção 5.2](https://www.rfc-editor.org/rfc/rfc8030.html#section-5.2).
