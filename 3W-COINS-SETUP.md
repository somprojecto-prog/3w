# 3W COINS — aplicação e ativação

O sistema está integrado no projeto existente 3W: carteira no perfil, referência no registo, desconto no checkout e gestão no Manager. A migração está em `supabase/3w-coins.sql`.

## Estado desta entrega

**A migração não foi executada na base de dados remota.** Até ser aplicada no projeto Supabase já usado pelo 3W, as tabelas e RPCs de Coins não existem e as funções correspondentes não ficam ativas. O site preserva a autenticação e os dados atuais; não é necessário criar uma nova conta ou um novo projeto.

## Aplicação manual

1. Faz uma cópia de segurança da base de dados e, se possível, testa primeiro num projeto Supabase de staging.
2. Confirma que a base atual contém as tabelas e colunas indicadas no cabeçalho de `supabase/3w-coins.sql` (`profiles`, `customers`, `orders`, `order_items`, `products`, `follows`, `product_reviews` e `chat_messages`). A migração pressupõe, entre outros campos, o papel em `profiles.role`, a associação de conta em `customers.auth_user_id`, e os estados de encomenda `entregue` e `recebido`.
3. Abre o **SQL Editor** do Supabase associado ao site, revê o ficheiro e executa-o manualmente como uma única migração.
4. Depois de a execução terminar sem erros, confirma a carteira no perfil e abre **Manager → 3W Rewards** com uma conta cujo papel seja `admin` ou `gestor`.

O script é transacional e cria as tabelas, políticas RLS, triggers e RPCs do módulo. Não substitui as tabelas de utilizadores, produtos, encomendas ou autenticação existentes. Não apliques o ficheiro noutro projeto Supabase por engano.

## Regras importantes

- As novas atividades elegíveis geram pedidos; os Tostões só são atribuídos depois da aprovação no Manager.
- As conversões e o resgate do desconto são calculados no servidor. O ledger e a auditoria administrativa são append-only.
- O código não executa migrações automaticamente.
- Não é feito backfill em massa de conquistas antigas. Atividades registadas antes da migração não geram automaticamente novos pedidos; encomendas históricas entregues são consideradas na verificação da primeira compra.
- A validação realizada nesta entrega foi local: 29 verificações de sintaxe JavaScript passaram e o parser PostgreSQL aceitou 114 instruções SQL. Não foi feita execução contra uma base Supabase nem um teste ponta a ponta com dados reais.
