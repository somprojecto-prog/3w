# 3W — segurança e ações antes de produção

## Alterações aplicadas neste pacote
- Cabeçalhos HTTP de segurança em `vercel.json`; CSP mantida compatível com os scripts inline e serviços externos já usados.
- `api/_seguranca.js` rejeita origem ausente ou diferente da origem do site. O limite em memória continua a ser apenas de melhor esforço, não substitui rate limiting distribuído.
- `api/notificar-pedido.js` deixou de registar valores de segredos e material das chaves push. A notificação ao gestor deixou de incluir nome, telefone, morada, pagamento ou itens; encaminha para o painel autenticado.
- Páginas de privacidade, termos e cookies/armazenamento local ampliadas. O aviso de preferências guarda a opção no dispositivo e não ativa analytics ou publicidade; não foi encontrado fornecedor de analytics/anúncios ativo no código analisado.

## URGENTE — rodar credenciais
A versão anterior de `api/notificar-pedido.js` registava em logs da Vercel valores integrais de `VAPID_PRIVATE_KEY` e `SUPABASE_SERVICE_ROLE_KEY`. Como logs existentes podem persistir, trata ambas como potencialmente expostas: **gera uma nova chave de serviço Supabase/usa o procedimento oficial de rotação disponível no projeto e uma nova chave VAPID**, atualiza as variáveis de ambiente, testa notificações e invalida/apaga logs antigos quando a plataforma permitir. Não coles segredos em código, chats ou relatórios. Revisa acessos e eventos no Supabase/Vercel desde a data do primeiro deploy desta versão.

## Verificações que só o operador pode fazer no serviço real
1. No Supabase, verifica RLS em **todas** as tabelas e buckets, políticas `anon`/`authenticated`, permissões de funções `SECURITY DEFINER`, acessos de Storage e funções RPC. O ficheiro `supabase/seguranca.sql` é diagnóstico somente de leitura; executa-o no projeto ativo e revê cada resultado. O código do ZIP não prova a configuração remota.
2. Confirma que a `service_role` e a chave privada VAPID só existem em variáveis server-side da Vercel; nunca em HTML/JavaScript público. Revê ambiente Preview e Production separadamente e protege/limita deployments e logs.
3. Restringe origens OAuth/redirect URLs no Supabase aos domínios exatos. Ativa confirmação de email, política robusta de palavra-passe, proteção contra credenciais vazadas e CAPTCHA/limites de tentativa quando disponíveis. Exige MFA às contas administrativas.
4. Confirma que só Admin/Gestor autorizados acedem ao painel e que esse controlo também existe no servidor/RLS, não apenas na interface. Testa com contas anónimas, cliente normal e gestor.
5. Faz testes de autorização em cada tabela/RPC/API: leitura/escrita de dados alheios, uploads, encomendas, mensagens, notificações push, moderação e eliminação. Valida também backups, retenção, recuperação e resposta a incidentes.
6. Confirma os fornecedores realmente ativos, contratos/transferências, prazos de retenção e a identidade jurídica/contacto do responsável. Estes dados não podem ser inferidos do código e estão assinalados nas páginas legais como pendentes.
7. Se ocorrer suspeita de incidente, preserva evidências, invalida sessões/tokens quando necessário e segue as obrigações locais de notificação.

## Limitações conhecidas
- A origem HTTP e rate limit em memória não impedem abuso distribuído, bots, nem protegem se uma conta legítima for comprometida. Usa rate limiting gerido e monitorização na plataforma.
- CSP ainda contém `'unsafe-inline'` e permite recursos/imagens HTTPS amplos por compatibilidade com a aplicação existente; isto não elimina XSS. Uma migração para nonce/hash, escaping seguro e validação de URLs exige auditoria separada dos scripts/HTML.
- A base de dados Supabase não foi ligada nem testada nesta edição. Não declarar o serviço inviolável nem publicar como “totalmente seguro”.
