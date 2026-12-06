# Instalação — Seller Monetization 3W

## Estado da entrega

A alteração visual do perfil e o módulo Seller Monetization estão incluídos no código. **A migração não foi aplicada ao Supabase e o site não foi publicado na Vercel.** A cobrança fica desligada por omissão. Neste estado, não existe ligação a um gateway, geração automática de referências, confirmação de pagamentos por webhook, débito ou transferência de dinheiro.

## Dependências do esquema existente

A migração pressupõe o esquema do marketplace 3W usado por este projecto:

- `public.profiles(id, role)`, com `role` igual a `admin` ou `gestor` para utilizadores do Manager;
- `public.products(seller_id, moderation_status)`;
- Supabase Auth, incluindo `auth.uid()` e `auth.users`.

O trigger de quota é anexado a `public.products` e é nomeado para correr depois do trigger existente `zzzz_products_vendedor_fixo`. Confirma estes nomes e a estrutura da base de dados antes de aplicar. Não executar numa instância diferente do projecto 3W.

## Aplicar a migração

1. Faz uma cópia de segurança da base de dados e verifica que tens acesso ao projecto Supabase correcto.
2. Abre `supabase/seller-monetization.sql`, revê-o e executa-o no SQL Editor do Supabase.
3. Confirma que as tabelas `seller_monetization_settings`, `seller_monetization_plans`, `seller_monetization_payment_methods`, `seller_monetization_exemptions`, `seller_monetization_subscriptions`, `seller_monetization_payments` e `seller_monetization_audit` foram criadas.
4. Confirma que `seller_monetization_settings.billing_enabled` começa como `false` e que os métodos de pagamento não têm confirmação automática.
5. Inicia sessão como `admin` ou `gestor`, abre o Manager e confirma que a área **SELLER MONETIZATION** carrega sem erros.
6. Configura planos e limites; deixa os métodos inactivos até existir contrato, instruções operacionais e confirmação com o fornecedor. Testa o fluxo com um plano/metodo de ensaio aprovado antes de activar a cobrança para vendedores.

A migração foi validada por um parser PostgreSQL local, mas **não foi executada num servidor PostgreSQL/Supabase**. A verificação local confirma a estrutura SQL exterior, não substitui a validação das funções PL/pgSQL, permissões e comportamento na instância real.

## Fluxo de pagamento presente

O vendedor pede um plano e selecciona um método. O pedido fica `pending`. Quando o método exigir referência, o Manager pode guardar uma referência que foi efectivamente criada no portal/banco do fornecedor. Essa referência e as instruções ficam visíveis no histórico do vendedor.

O Manager confirma o pagamento apenas depois de verificar a transacção fora do 3W. A confirmação activa a subscrição usando as condições copiadas no pedido. Os métodos por referência exigem uma referência registada antes da confirmação. Cancelamentos e reembolsos são igualmente registos administrativos: marcar um pagamento como reembolsado **não transfere fundos**.

O módulo não pede nem guarda credenciais de gateway, dados completos de cartão ou palavras-passe. Para automatizar pagamentos mais tarde, será necessário escolher e contratar um fornecedor, confirmar a elegibilidade do modelo marketplace, configurar segredos apenas no servidor e implementar callbacks autenticados e idempotentes, seguidos de testes antes da activação.

## Efeito sobre produtos e direitos

Desactivar a cobrança volta a permitir publicações sem bloquear novos produtos. Desactivar ou editar um plano não altera as condições guardadas em subscrições já activas. O trigger nunca elimina produtos: quando a cobrança estiver activa, pode impedir novas inserções se o vendedor exceder o limite ou esgotar créditos. A migração não altera a carteira nem a lógica de 3W COINS.

## Validações realizadas

Os dois novos ficheiros JavaScript passaram `node --check`; os HTML do Manager, perfil e publicação passaram o parser HTML local. O SQL passou análise estrutural com `pglast`. Não houve autenticação real no Manager, teste de ponta a ponta, chamada ao Supabase, pagamento, nem publicação na Vercel.