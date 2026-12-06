# Notificações Push 3W — instalação e limites

## O que foi alterado

- O módulo Push já era carregado indirectamente nas páginas principais através de `assets/store-common.js`; manteve-se esse carregamento único.
- A permissão deixou de ser pedida no primeiro clique genérico ou como consequência de criar conta. Utilizadores autenticados sem permissão recebem um convite claro e só o botão **Ativar notificações** abre o pedido do navegador.
- Com permissão já concedida, o site volta a guardar a subscrição quando o utilizador abre uma página do mercado.
- Foram ligados os alertas de novo seguidor e pedido de amizade a um endpoint que valida sessão, relação real na base de dados, recência do evento, origem e limite de pedidos.
- Os sons reproduzidos com o site aberto passam a ser mais distintos para mensagens, encomendas, estados e eventos sociais. Existe um padrão de toque para `chamada`, mas não há actualmente chamadas de voz/WebRTC na aplicação a emitir esse evento.

## Preparação Supabase

No Supabase SQL Editor, executar uma vez `supabase/push-notifications-marketplace.sql`. O script cria/garante a tabela `chat_push_subscriptions`, políticas RLS e a RPC `chat_save_push`, necessária para associar a subscrição ao utilizador autenticado.

## Preparação Vercel

O novo endpoint é `api/notificar-social.js` e usa as mesmas variáveis já usadas pelos endpoints Push existentes: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`. Não foi feita publicação nem alteração de variáveis nesta entrega. Depois de o utilizador publicar o código na Vercel, deve confirmar que essas variáveis continuam definidas e testar com `mercado/teste-notificacoes.html`.

## O que depende do navegador e do dispositivo

- A pessoa tem de aceitar notificações e o sistema não pode bloquear ou silenciar a aplicação. Modo Não Incomodar, canais de notificação, volume, poupança de bateria e definições do fabricante podem alterar ou impedir som/vibração.
- Em iPhone/iPad, Web Push requer iOS/iPadOS 16.4 ou superior e a aplicação adicionada ao ecrã principal e aberta a partir do ícone. O som é controlado pelo iOS; o site não consegue escolher um ficheiro de toque arbitrário em segundo plano.
- Em segundo plano, o service worker apresenta a notificação do sistema. O código Web não consegue reproduzir áudio arbitrário com o site fechado. O som personalizado gerado por Web Audio só pode tocar quando uma página está aberta, e o navegador pode exigir uma interacção anterior.
- A entrega depende também da rede, do serviço Push do navegador e da subscrição válida. Não é tecnicamente possível garantir 100% de entrega em todos os dispositivos.
- Não existe actualmente sinalização nem interface de chamadas de voz no projecto. Para tocar um toque de chamada e permitir atender/recusar fora do site, é necessário primeiro implementar a funcionalidade de chamadas e a respectiva sinalização; esta alteração não simula uma chamada.
