# 3W — Mercado e Entretenimento

## Novidades desta versão
- O site deixou de ser uma loja: agora é o **mercado 3W** (o 3W é o intermediário entre quem compra e quem vende) e um espaço de entretenimento para amigos e famílias.
- A pasta `loja/` passou a chamar-se `mercado/` (os links antigos `/loja/...` são redirecionados no `vercel.json`).
- Painel: nova secção **Comunidade & entretenimento** (Vendedores, Vídeos, Status) — ficheiro `assets/manager-comunidade.js`.
- Contactos: "Podem contactar-me pelo meu perfil do 3W, @som".
- Supabase → Authentication → URL Configuration: troca `.../loja/conta.html` por `.../mercado/conta.html` nas Redirect URLs (login com Google).

## Estrutura do projeto
```
/mercado/index.html        → Interface do cliente (pública)
/manager/index.html     → Login do painel de gestão
/manager/signup.html    → Criar conta (Admin ou Gestor)
/manager/dashboard.html → Painel protegido (produtos, encomendas, stock...)
/supabase/schema.sql    → Base de dados a correr no Supabase
/assets/                → Logo e estilos partilhados
```

## Passos para colocar tudo a funcionar

### 1. Criar o projeto no Supabase
1. Vai a [supabase.com](https://supabase.com) → **New project**
2. Vai a **SQL Editor** → cola o conteúdo de `supabase/schema.sql` → **Run**
3. Vai a **Project Settings → API** → copia o **Project URL** e a **anon public key**

### 2. Ligar o site ao Supabase
Abre estes 3 ficheiros e substitui `COLA_AQUI_O_TEU_PROJECT_URL` e `COLA_AQUI_A_TUA_ANON_KEY`:
- `mercado/index.html`
- `manager/index.html`
- `manager/signup.html`
- `manager/dashboard.html`

### 3. Publicar no GitHub (grátis, com GitHub Pages)
1. Cria um repositório novo no GitHub
2. Envia esta pasta completa para o repositório
3. Vai a **Settings → Pages** → escolhe a branch `main` → **Save**
4. O teu site fica disponível em:
   - Cliente: `https://teu-usuario.github.io/nome-repo/mercado/`
   - Gestor: `https://teu-usuario.github.io/nome-repo/manager/`

### 4. Corrigir o registo (signup) e ativar contas de cliente
Corre por esta ordem no SQL Editor:
1. `supabase/fix-signup-trigger.sql` — cria o perfil automaticamente para Admin/Gestor e evita erros de permissão
2. `supabase/add-customer-accounts.sql` — liga a tabela de clientes ao login e permite criar conta, editar perfil e ver as próprias encomendas na loja

### 5. Criar a primeira conta de Admin
Abre `manager/signup.html`, escolhe **Admin**, regista-te. Depois entra em `manager/index.html`.

## Páginas da loja
- `mercado/index.html` — página inicial
- `mercado/carrinho.html` — carrinho e checkout (nome, telefone, morada, método de pagamento)
- `mercado/favoritos.html` — produtos guardados com ♡
- `mercado/conta.html` — login/registo do cliente + perfil, encomendas e favoritos

O carrinho e os favoritos usam `localStorage` (guardados no aparelho); a conta do cliente usa o Supabase Auth, tal como o painel do gestor, mas sem nenhuma sobreposição de permissões — um cliente nunca ganha acesso ao painel de gestão.

## Nota técnica: biblioteca do Supabase local
A biblioteca do Supabase (`assets/supabase.js`) está guardada dentro do próprio projeto, em vez de vir de um CDN externo (jsDelivr/unpkg). Isto evita falhas de "Liga o Supabase primeiro" ou "Indisponível" causadas por redes móveis, operadoras ou bloqueadores que impeçam o carregamento de scripts externos — o ficheiro carrega sempre do mesmo sítio que o resto do site.

## Conta obrigatória para comprar, favoritos e avaliações
- Corre `supabase/customer-accounts-and-reviews.sql` no SQL Editor do Supabase (cria/garante `customers`, `orders` e a nova tabela `product_reviews`, com RLS)
- Adicionar ao carrinho, guardar nos favoritos e avaliar um produto agora **exigem sessão iniciada**; se a pessoa não tiver conta, é enviada para `conta.html`, e a ação (ex: "adicionar ao carrinho") conclui-se sozinha assim que ela entra
- Qualquer cliente com conta pode comentar e avaliar (1–5 estrelas) um produto uma vez; pode editar a sua própria avaliação depois. Só o Admin ou o Gestor (painel `manager/`) pode apagar a avaliação de outra pessoa — o próprio cliente também pode apagar a sua
- `mercado/produto.html` deixou de usar produtos de exemplo fixos: agora lê o produto real do Supabase pelo `?id=` (o mesmo `id` usado nos cartões da loja) e mostra "Produto não encontrado" se o id não existir
- Os cartões de produto na página inicial agora abrem `produto.html?id=...` ao serem tocados (fora do ♡ e do +)

### Ativar "Continuar com Google"
Isto configura-se no painel do Supabase, não no código:
1. Na Google Cloud Console, cria um **OAuth Client ID** (tipo "Web application") e adiciona como *Authorized redirect URI*: `https://ijbkwdtooypmgngtuwpy.supabase.co/auth/v1/callback`
2. No Supabase: **Authentication → Providers → Google** → ativa e cola o Client ID e o Client Secret
3. Em **Authentication → URL Configuration**, adiciona o URL do teu site (`https://<utilizador>.github.io/Roque-digital-/mercado/conta.html`) a **Redirect URLs**, para o Supabase aceitar devolver a pessoa para lá depois do login com Google

## Categorias clicáveis e barras da home editáveis
- Corre `supabase/home-sections-and-categories.sql` no SQL Editor (cria `home_sections` e `home_section_products`, com RLS)
- Tocar numa categoria na página inicial agora abre `mercado/categoria.html?id=...`, com todos os produtos dessa categoria
- Cada uma das 3 barras da home (Destaques, Mais vendidos, Novidades) tem "Ver tudo →" a abrir `mercado/secao.html?slug=...` com a lista completa
- No painel de gestão, novo separador **Início**: dá para mudar o nome de cada barra e escolher à mão quais produtos aparecem nela (adicionar/remover). Sem produtos escolhidos, a barra continua a preencher-se sozinha como antes

## Importante — separação Cliente / Gestor
O painel de gestor **não tem nenhum link a partir da loja do cliente**. É uma pasta e um conjunto de páginas totalmente separadas, protegidas por login (Supabase Auth). Só quem tiver conta com função `admin` ou `gestor` consegue entrar no dashboard.

## Mercado (clientes vendem) + Perfil de vendedor
- Corre `supabase/marketplace.sql` no SQL Editor do Supabase (uma vez; pode repetir sem problema).
- `mercado/vender.html` — o cliente publica um produto (até 6 fotos + vídeo opcional). Aparece no perfil dele e na secção **Da comunidade** da página inicial.
- `mercado/perfil.html` — perfil de vendedor da loja: `perfil.html` (o meu) ou `perfil.html?u=@utilizador` (de outra pessoa). Tem nota de 24 h, banners (links), seguidores/a seguir, grelha 3 colunas com visualizações, separadores Publicações / Vídeos / Republicações / Marcado.
- Cada cartão de produto mostra o vendedor por baixo (foto + @). Produtos da loja mostram "3W Store".
- O Admin/Gestor continua a poder pausar ou apagar qualquer produto no painel (separador Produtos).

## Apagar, Mensagens novas e Status (24 h)
Corre **uma vez** `supabase/apagar-mensagens-status.sql` no SQL Editor do Supabase (pode repetir sem problema).

Depois corre também `supabase/corrigir-autoria-e-status.sql`: o autor de um vídeo/produto deixa de mudar quando outra pessoa o vê, os vídeos já trocados voltam ao verdadeiro autor, e o Status passa a ser visto só por quem te segue.

- **Apagar** — cada pessoa apaga o que é seu:
  - Mensagens: toca (ou mantém premido) numa mensagem → *Apagar para mim* (qualquer pessoa) ou *Apagar para todos* (só quem enviou). No ⋯ de uma conversa também dá para *Apagar conversa* (só para ti).
  - Produtos: no perfil, na página do produto (botão *Apagar produto* só aparece ao dono) e no feed de vídeos. Se o produto já tiver encomendas, é retirado da loja mas fica no histórico.
  - Vídeos: no perfil e no feed de vídeos (menu ⋯).
  - Status: abre o teu status → ⋯ → *Apagar status*.
- **Mensagens** (`mercado/mensagens.html`) — novo design para clientes, parceiros, fornecedores e amigos: faixa de status no topo, filtros (Não lidas, Amigos, Parcerias, Clientes, Fornecedores), etiquetas por conversa, ✓/✓✓ de leitura, botão **+** para partilhar foto/vídeo, *os meus produtos*, favoritos ou uma **proposta de parceria**.
- **Status** (`mercado/status.html`) — substitui o botão do WhatsApp e funciona quase igual ao do WhatsApp: anel dividido por cada atualização, *Atualizações recentes / vistas / silenciadas*, status de texto com 10 cores e 5 letras, emojis, privacidade (*Todos* ou *Só amigos*), tocar para avançar, manter premido para pausar, deslizar para baixo para fechar e para cima para responder, reações rápidas, ❤️ gosto (também com duplo toque), *Visto por* com gostos, e *Os meus status* com visualizações e apagar.
   Cada pessoa publica texto, foto, vídeo (até 60 s) ou um dos seus produtos; desaparece ao fim de 24 h. Quem vê pode responder (vai para as Mensagens) e o dono vê quem viu.


## Poupar armazenamento (plano grátis)
- Fotos são reduzidas para 1280 px e guardadas em WebP; vídeos: máx. 1 min e 20 MB; Status: máx. 30 s e 10 MB (a gravação na app já ajusta a qualidade a 720p).
- Corre `supabase/limites-armazenamento.sql` para o próprio Supabase recusar ficheiros grandes demais (vídeos 20 MB, status 10 MB, anúncios 10 MB).
- `api/limpar-status.js` apaga todos os dias (3h) os ficheiros e linhas dos Status expirados. Na Vercel, cria a variável `CRON_SECRET` (um texto secreto qualquer) além de `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`.

## Notificações push da comunidade
- Corre uma vez `supabase/notificacoes-comunidade.sql` no SQL Editor do Supabase. A migração é aditiva e acrescenta marcas para impedir avisos duplicados.
- Os push do mercado abrangem mensagens (uma notificação por mensagem, sem substituir a anterior), gostos e comentários em vídeos/Status, avaliações de produtos, novos seguidores, pedidos de amizade, produtos publicados/aprovados, produtos que atinjam cinco unidades vendidas, estados de encomenda e notificações de venda já existentes.
- As notificações usam títulos curtos, pré-visualizações, ícones 3W e sons distintos quando a página está aberta. O desenho exterior do cartão com a página fechada é escolhido pelo Android/iOS/browser e não pode ser totalmente personalizado pelo site.
- O painel da conta permite ativar notificações e ligar/desligar/testar o som. O browser só pede permissão depois de a pessoa escolher ativar (ou durante o registo, que já explica esse pedido).
- Com a página aberta, o 3W toca um som curto por categoria. Com a página fechada/em segundo plano, o som é controlado pelo sistema operativo e pelas definições do browser; uma página web não consegue substituir esse toque do sistema.
- Para receber push no iPhone/iPad, é necessário adicionar o 3W ao ecrã principal e abrir a aplicação instalada. Em computador/Android, o browser tem de permitir notificações e a subscrição tem de ser guardada na conta.
- As funções Vercel usam as variáveis server-side já existentes para Web Push (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`). Nunca coloques a chave `service_role` no frontend.
- A migração SQL, por si só, não activa o envio: publica também os ficheiros do projecto na Vercel e confirma que as duas chaves VAPID correspondem à chave pública usada pelo site. Depois abre `/mercado/teste-notificacoes.html`, toca em **Ativar e guardar** e em **Enviar teste**; a página indica se falta uma variável, uma subscrição ou se o envio foi recusado.

## Chamadas de voz e vídeo
- Corre `supabase/chamadas-voz-video.sql` no SQL Editor do Supabase. Esta migração cria sessões e sinais WebRTC com RLS limitada aos participantes e activa a publicação Realtime.
- Publica na Vercel os ficheiros alterados, incluindo `assets/chamadas-webrtc.js`, `mercado/mensagens.html`, `mercado/sw-mercado.js` e `api/notificar-evento.js`. Os botões de voz e vídeo ficam no cabeçalho de cada conversa; os convites também podem chegar por push a quem tenha subscrição activa.
- O site tem de estar em HTTPS e cada pessoa tem de autorizar o microfone (e a câmara, para vídeo). Quem inicia tem de manter o 3W aberto durante a chamada; quem recebe pode tocar no push para abrir a conversa e atender. Isto não transforma o site numa aplicação telefónica em segundo plano.
- A ligação usa WebRTC com STUN, sem servidor TURN configurado. Algumas redes empresariais, móveis ou com NAT restritivo podem exigir um serviço TURN para estabelecer a chamada; sem TURN, a ligação não é garantida em todas as redes.
