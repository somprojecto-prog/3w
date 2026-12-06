// /api/notificar-evento.js
// Push do 3W para gestores e utilizadores autenticados.
// Os eventos são validados no servidor, deduplicados na base de dados e enviados
// apenas às subscrições relevantes (nunca se aceita um destinatário arbitrário).
import webpush from 'web-push';
import { origemValida, limite } from './_seguranca.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ICONES = {
  conta:     { icon: '/assets/notif-conta.png',     badge: '/assets/badge-conta.png' },
  avaliacao: { icon: '/assets/notif-avaliacao.png', badge: '/assets/badge-avaliacao.png' },
  estado:    { icon: '/assets/notif-encomenda.png', badge: '/assets/badge-encomenda.png' },
  produto:   { icon: '/assets/notif-encomenda.png', badge: '/assets/badge-encomenda.png' },
  social:    { icon: '/assets/notif-mensagem.png',  badge: '/assets/badge-mensagem.png' }
};
const ESTADOS = {
  confirmado:    ['Encomenda confirmada', 'foi confirmada. Já estamos a tratar dela!'],
  em_preparacao: ['Encomenda em preparação', 'está a ser preparada.'],
  enviado:       ['Encomenda a caminho', 'já foi enviada.'],
  entregue:      ['Encomenda entregue', 'foi entregue. Obrigado pela compra!'],
  cancelado:     ['Encomenda cancelada', 'foi cancelada.']
};
const corta = (t, n) => { t = String(t == null ? '' : t); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const recente = (data, ms) => { const t = new Date(data || 0).getTime(); return Number.isFinite(t) && Date.now() - t <= ms && t <= Date.now() + 60000; };

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método não permitido' });
  }
  if (!origemValida(req)) return res.status(403).json({ error: 'Origem não permitida' });

  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(500).json({ error: 'Configuração do servidor incompleta' });
  }

  const base = SUPABASE_URL.replace(/\/+$/, '');
  const admin = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` };
  const rest = (caminho, opcoes = {}) => fetch(`${base}/rest/v1/${caminho}`, { ...opcoes, headers: { ...admin, ...(opcoes.headers || {}) } });
  const json = async (r) => {
    if (r.ok) return r.json();
    throw new Error(`Supabase REST respondeu HTTP ${r.status}`);
  };
  const reservar = async (caminho, campos) => {
    const r = await rest(caminho, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify(campos) });
    return json(r);
  };
  const reservarEvento = (tabela, filtros, coluna) => {
    const query = Object.entries(filtros).map(([k, v]) => `${k}=eq.${encodeURIComponent(v)}`).join('&');
    return reservar(`${tabela}?${query}&${coluna}=is.null`, { [coluna]: new Date().toISOString() });
  };

  async function enviar(subs, tabela, payload) {
    if (!subs.length) return { enviados: 0, falhas: 0 };
    webpush.setVapidDetails('mailto:contacto@roquedigital.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    const dados = JSON.stringify(payload);
    const expirados = [];
    const resultados = await Promise.allSettled(subs.map((s) =>
      webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, dados, { urgency: 'high', TTL: 86400 })
        .catch((err) => { if (err && (err.statusCode === 404 || err.statusCode === 410)) expirados.push(s.id); throw err; })
    ));
    if (expirados.length) await rest(`${tabela}?id=in.(${expirados.join(',')})`, { method: 'DELETE' }).catch(() => {});
    const enviados = resultados.filter((r) => r.status === 'fulfilled').length;
    return { enviados, falhas: resultados.length - enviados };
  }

  const gestores = async () => json(await rest('push_subscriptions?select=id,endpoint,p256dh,auth'));
  const doCliente = async (uid) => json(await rest(`chat_push_subscriptions?user_id=eq.${uid}&select=id,endpoint,p256dh,auth`));
  const nomeCliente = async (uid) => (await json(await rest(`customers?auth_user_id=eq.${uid}&select=full_name,username,avatar_url`)))[0] || {};
  const seguidores = async (uid) => (await json(await rest(`follows?following_id=eq.${uid}&select=follower_id`))).map((x) => x.follower_id).filter((x) => UUID.test(String(x)));
  async function enviarAUtilizadores(ids, payload) {
    const unicos = [...new Set(ids)].filter((id) => UUID.test(String(id)));
    if (!unicos.length) return { enviados: 0, falhas: 0 };
    const subs = [];
    for (let i = 0; i < unicos.length; i += 100) {
      const parte = unicos.slice(i, i + 100);
      const rows = await json(await rest(`chat_push_subscriptions?user_id=in.(${parte.join(',')})&select=id,endpoint,p256dh,auth`));
      subs.push(...rows);
    }
    const porEndpoint = [...new Map(subs.map((s) => [s.endpoint, s])).values()];
    return enviar(porEndpoint, 'chat_push_subscriptions', payload);
  }
  const payloadSocial = (tipo, title, body, tag, url) => ({ ...ICONES.social, tipo, title: corta(title, 100), body: corta(body, 180), tag, url });

  try {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ error: 'Sem sessão' });
    const rUser = await fetch(`${base}/auth/v1/user`, { headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` } });
    if (!rUser.ok) return res.status(401).json({ error: 'Sessão inválida' });
    const user = await rUser.json();
    if (!limite(`notificar-evento:${user.id}`, 30, 60000)) return res.status(429).json({ error: 'Muitos pedidos. Espera um minuto.' });

    const corpo = req.body || {};
    const tipo = corpo.tipo;

    // Nova conta de cliente -> gestores.
    if (tipo === 'conta_nova') {
      const linhas = await reservar(`customers?auth_user_id=eq.${user.id}&welcome_notified_at=is.null`, { welcome_notified_at: new Date().toISOString() });
      if (!linhas.length) return res.status(200).json({ ok: true, aviso: 'Já notificada' });
      const c = linhas[0];
      return res.status(200).json({ ok: true, ...(await enviar(await gestores(), 'push_subscriptions', {
        ...ICONES.conta, tipo: 'conta', title: 'Nova conta de cliente',
        body: `${corta(c.full_name || 'Cliente', 60)}${c.email ? '\n' + corta(c.email, 80) : ''}`,
        tag: `conta-${user.id}`, url: '/manager/dashboard.html'
      })) });
    }

    // Nova avaliação -> gestores.
    if (tipo === 'avaliacao_nova') {
      const id = corpo.review_id || '';
      if (!UUID.test(id)) return res.status(400).json({ error: 'Avaliação inválida' });
      const rev = (await json(await rest(`product_reviews?id=eq.${id}&select=id,product_id,customer_id,rating,comment`)))[0];
      if (!rev) return res.status(404).json({ error: 'Avaliação não encontrada' });
      const cli = (await json(await rest(`customers?id=eq.${rev.customer_id}&select=auth_user_id,full_name`)))[0];
      if (!cli || cli.auth_user_id !== user.id) return res.status(403).json({ error: 'Não autorizado' });
      if (!(await reservar(`product_reviews?id=eq.${id}&push_sent_at=is.null`, { push_sent_at: new Date().toISOString() })).length) return res.status(200).json({ ok: true, aviso: 'Já notificada' });
      let produto = 'um produto';
      try { const p = (await json(await rest(`products?id=eq.${encodeURIComponent(rev.product_id)}&select=name`)))[0]; if (p && p.name) produto = p.name; } catch (e) {}
      const estrelas = Math.max(1, Math.min(5, Number(rev.rating) || 0));
      return res.status(200).json({ ok: true, ...(await enviar(await gestores(), 'push_subscriptions', {
        ...ICONES.avaliacao, tipo: 'avaliacao', title: `Nova avaliação ${'★'.repeat(estrelas)}${'☆'.repeat(5 - estrelas)}`,
        body: `${corta(cli.full_name || 'Cliente', 40)} avaliou ${corta(produto, 50)}${rev.comment ? '\n“' + corta(rev.comment, 100) + '”' : ''}`,
        tag: `avaliacao-${id}`, url: '/manager/dashboard.html'
      })) });
    }

    // Produto submetido para análise -> gestores.
    if (tipo === 'produto_novo') {
      const pid = String(corpo.product_id || '');
      if (!pid || pid.length > 64) return res.status(400).json({ error: 'Produto inválido' });
      const prod = (await json(await rest(`products?id=eq.${encodeURIComponent(pid)}&select=id,name,price,seller_id,moderation_status,created_at`)))[0];
      if (!prod) return res.status(404).json({ error: 'Produto não encontrado' });
      if (prod.seller_id !== user.id) return res.status(403).json({ error: 'Não autorizado' });
      if (prod.moderation_status !== 'pending') return res.status(200).json({ ok: true, aviso: 'Não precisa de análise' });
      if (!recente(prod.created_at, 3 * 60 * 1000)) return res.status(200).json({ ok: true, aviso: 'Produto antigo' });
      if (!(await reservarEvento('products', { id: prod.id }, 'moderation_push_notified_at')).length) return res.status(200).json({ ok: true, aviso: 'Já notificada' });
      const vend = await nomeCliente(user.id);
      const preco = Number(prod.price);
      return res.status(200).json({ ok: true, ...(await enviar(await gestores(), 'push_subscriptions', {
        ...ICONES.produto, tipo: 'produto', title: 'Produto novo para analisar',
        body: `${corta(prod.name || 'Produto', 60)}${Number.isFinite(preco) ? ' — ' + preco : ''}\npor ${corta(vend.full_name || 'Vendedor', 40)}`,
        tag: `produto-${prod.id}`, url: '/manager/dashboard.html'
      })) });
    }

    // Chamada recebida -> só o participante que iniciou pode notificar o destinatário da sessão.
    if (tipo === 'chamada_entrada') {
      const id = String(corpo.call_id || '');
      if (!UUID.test(id)) return res.status(400).json({ error: 'Chamada inválida' });
      const call = (await json(await rest(`call_sessions?id=eq.${id}&select=id,caller_id,receiver_id,media_type,status,created_at,expires_at`)))[0];
      if (!call || call.caller_id !== user.id) return res.status(403).json({ error: 'Não autorizado' });
      if (call.status !== 'ringing' || new Date(call.expires_at).getTime() <= Date.now() || !recente(call.created_at, 2 * 60 * 1000)) {
        return res.status(200).json({ ok: true, aviso: 'Chamada já não está activa' });
      }
      const subs = await doCliente(call.receiver_id);
      if (!subs.length) return res.status(200).json({ ok: true, enviados: 0, aviso: 'Destinatário sem subscrição push' });
      if (!(await reservarEvento('call_sessions', { id }, 'call_push_notified_at')).length) {
        return res.status(200).json({ ok: true, aviso: 'Convite já notificado' });
      }
      const autor = await nomeCliente(user.id);
      const nome = autor.username ? '@' + autor.username : autor.full_name || 'Alguém';
      const video = call.media_type === 'video';
      const payload = payloadSocial(
        'chamada', `${nome} está a ligar-te`,
        `${video ? '📹 Chamada de vídeo' : '📞 Chamada de voz'} · Toca para atender no 3W`, `chamada-${id}`,
        `/mercado/mensagens.html?com=${encodeURIComponent(user.id)}&call=${encodeURIComponent(id)}`
      );
      if (autor.avatar_url && /^https?:\/\//i.test(autor.avatar_url)) payload.icon = autor.avatar_url;
      return res.status(200).json({ ok: true, ...(await enviar(subs, 'chat_push_subscriptions', payload)) });
    }

    // Novo seguidor -> avisar a pessoa que foi seguida.
    if (tipo === 'novo_seguidor') {
      const alvo = String(corpo.target_id || '');
      if (!UUID.test(alvo) || alvo === user.id) return res.status(400).json({ error: 'Utilizador inválido' });
      const row = (await json(await rest(`follows?follower_id=eq.${user.id}&following_id=eq.${alvo}&select=follower_id,following_id,created_at,push_notified_at`)))[0];
      if (!row || !recente(row.created_at, 10 * 60 * 1000)) return res.status(404).json({ error: 'Seguimento não encontrado' });
      if (!(await reservarEvento('follows', { follower_id: user.id, following_id: alvo }, 'push_notified_at')).length) return res.status(200).json({ ok: true, aviso: 'Já notificada' });
      const autor = await nomeCliente(user.id);
      return res.status(200).json({ ok: true, ...(await enviarAUtilizadores([alvo], payloadSocial('seguidor', 'Novo seguidor', `${autor.full_name || 'Alguém'} começou a seguir-te.`, `seguidor-${user.id}`, '/mercado/conta.html'))) });
    }

    // Pedido de amizade -> avisar o destinatário, nunca um alvo indicado sem relação real.
    if (tipo === 'pedido_amizade') {
      const alvo = String(corpo.target_id || '');
      if (!UUID.test(alvo) || alvo === user.id) return res.status(400).json({ error: 'Utilizador inválido' });
      const row = (await json(await rest(`friendships?requester_id=eq.${user.id}&addressee_id=eq.${alvo}&status=eq.pending&select=id,created_at,push_notified_at`)))[0];
      if (!row || !recente(row.created_at, 10 * 60 * 1000)) return res.status(404).json({ error: 'Pedido de amizade não encontrado' });
      if (!(await reservarEvento('friendships', { requester_id: user.id, addressee_id: alvo }, 'push_notified_at')).length) return res.status(200).json({ ok: true, aviso: 'Já notificada' });
      const autor = await nomeCliente(user.id);
      return res.status(200).json({ ok: true, ...(await enviarAUtilizadores([alvo], payloadSocial('amizade', 'Novo pedido de amizade', `${autor.full_name || 'Alguém'} quer adicionar-te como amigo.`, `amizade-${row.id}`, '/mercado/conta.html'))) });
    }

    // Gosto num vídeo -> avisar o autor do vídeo (uma vez por gosto).
    if (tipo === 'video_gosto') {
      const id = String(corpo.video_id || '');
      if (!UUID.test(id)) return res.status(400).json({ error: 'Vídeo inválido' });
      const gosto = (await json(await rest(`video_likes?video_id=eq.${id}&user_id=eq.${user.id}&select=video_id,user_id,created_at,push_notified_at`)))[0];
      if (!gosto || !recente(gosto.created_at, 10 * 60 * 1000)) return res.status(404).json({ error: 'Gosto não encontrado' });
      const video = (await json(await rest(`videos?id=eq.${id}&select=id,user_id`)))[0];
      if (!video) return res.status(404).json({ error: 'Vídeo não encontrado' });
      if (video.user_id === user.id) return res.status(200).json({ ok: true, aviso: 'Gosto próprio' });
      if (!(await reservarEvento('video_likes', { video_id: id, user_id: user.id }, 'push_notified_at')).length) return res.status(200).json({ ok: true, aviso: 'Já notificada' });
      const autor = await nomeCliente(user.id), nome = autor.username ? '@' + autor.username : autor.full_name || 'Alguém';
      return res.status(200).json({ ok: true, ...(await enviarAUtilizadores([video.user_id], payloadSocial('gosto', `❤️ ${nome} gostou do teu vídeo`, 'Abre o 3W para ver a publicação.', `video-gosto-${id}-${user.id}`, `/mercado/videos.html?v=${id}`))) });
    }

    // Comentário num vídeo -> avisar o autor, com uma pré-visualização curta.
    if (tipo === 'video_comentario') {
      const id = String(corpo.comment_id || '');
      if (!UUID.test(id)) return res.status(400).json({ error: 'Comentário inválido' });
      const comentario = (await json(await rest(`video_comments?id=eq.${id}&select=id,video_id,user_id,body,created_at,push_notified_at`)))[0];
      if (!comentario || comentario.user_id !== user.id) return res.status(404).json({ error: 'Comentário não encontrado' });
      if (!recente(comentario.created_at, 10 * 60 * 1000)) return res.status(200).json({ ok: true, aviso: 'Comentário antigo' });
      const video = (await json(await rest(`videos?id=eq.${comentario.video_id}&select=id,user_id`)))[0];
      if (!video) return res.status(404).json({ error: 'Vídeo não encontrado' });
      if (video.user_id === user.id) return res.status(200).json({ ok: true, aviso: 'Comentário no próprio vídeo' });
      if (!(await reservarEvento('video_comments', { id }, 'push_notified_at')).length) return res.status(200).json({ ok: true, aviso: 'Já notificada' });
      const autor = await nomeCliente(user.id), nome = autor.username ? '@' + autor.username : autor.full_name || 'Alguém';
      return res.status(200).json({ ok: true, ...(await enviarAUtilizadores([video.user_id], payloadSocial('comentario', `💬 ${nome} comentou no teu vídeo`, `“${corta(comentario.body, 130)}”`, `video-comentario-${id}`, `/mercado/videos.html?v=${video.id}`))) });
    }

    // Gosto num Status -> avisar o autor, apenas enquanto o Status está activo.
    if (tipo === 'status_gosto') {
      const id = String(corpo.status_id || '');
      if (!UUID.test(id)) return res.status(400).json({ error: 'Status inválido' });
      const status = (await json(await rest(`statuses?id=eq.${id}&select=id,user_id,expires_at`)))[0];
      if (!status || new Date(status.expires_at).getTime() <= Date.now()) return res.status(404).json({ error: 'Status expirado' });
      const vista = (await json(await rest(`status_views?status_id=eq.${id}&viewer_id=eq.${user.id}&select=status_id,viewer_id,liked,like_push_notified_at`)))[0];
      if (!vista || vista.liked !== true) return res.status(404).json({ error: 'Gosto não encontrado' });
      if (status.user_id === user.id) return res.status(200).json({ ok: true, aviso: 'Gosto próprio' });
      if (!(await reservarEvento('status_views', { status_id: id, viewer_id: user.id, liked: true }, 'like_push_notified_at')).length) return res.status(200).json({ ok: true, aviso: 'Já notificada' });
      const autor = await nomeCliente(user.id), nome = autor.username ? '@' + autor.username : autor.full_name || 'Alguém';
      return res.status(200).json({ ok: true, ...(await enviarAUtilizadores([status.user_id], payloadSocial('gosto', `❤️ ${nome} gostou do teu Status`, 'Abre o 3W para ver quem reagiu.', `status-gosto-${id}-${user.id}`, `/mercado/status.html?u=${status.user_id}`))) });
    }

    // Avaliação de produto -> avisar o vendedor; a avaliação continua também a avisar os gestores.
    if (tipo === 'avaliacao_vendedor') {
      const id = String(corpo.review_id || '');
      if (!UUID.test(id)) return res.status(400).json({ error: 'Avaliação inválida' });
      const rev = (await json(await rest(`product_reviews?id=eq.${id}&select=id,product_id,customer_id,rating,comment,created_at`)))[0];
      if (!rev) return res.status(404).json({ error: 'Avaliação não encontrada' });
      const cli = (await json(await rest(`customers?id=eq.${rev.customer_id}&select=auth_user_id,full_name,username`)))[0];
      if (!cli || cli.auth_user_id !== user.id) return res.status(403).json({ error: 'Não autorizado' });
      if (!recente(rev.created_at, 10 * 60 * 1000)) return res.status(200).json({ ok: true, aviso: 'Avaliação antiga' });
      const produto = (await json(await rest(`products?id=eq.${encodeURIComponent(rev.product_id)}&select=id,name,seller_id`)))[0];
      if (!produto || !produto.seller_id) return res.status(404).json({ error: 'Vendedor não encontrado' });
      if (produto.seller_id === user.id) return res.status(200).json({ ok: true, aviso: 'Avaliação própria' });
      if (!(await reservarEvento('product_reviews', { id }, 'seller_push_notified_at')).length) return res.status(200).json({ ok: true, aviso: 'Já notificada' });
      const estrelas = Math.max(1, Math.min(5, Number(rev.rating) || 1));
      const nome = cli.username ? '@' + cli.username : cli.full_name || 'Um cliente';
      const trecho = rev.comment ? ` — “${corta(rev.comment, 90)}”` : '';
      return res.status(200).json({ ok: true, ...(await enviarAUtilizadores([produto.seller_id], {
        ...ICONES.avaliacao, tipo: 'avaliacao', title: `⭐ Nova avaliação · ${estrelas}/5`,
        body: `${nome} avaliou ${corta(produto.name || 'o teu produto', 55)}${trecho}`,
        tag: `avaliacao-vendedor-${id}`, url: `/mercado/produto.html?id=${encodeURIComponent(produto.id)}`
      })) });
    }

    // Produto aprovado/publicado -> seguidores do vendedor.
    if (tipo === 'produto_publicado') {
      const pid = String(corpo.product_id || '');
      if (!pid || pid.length > 64) return res.status(400).json({ error: 'Produto inválido' });
      const prod = (await json(await rest(`products?id=eq.${encodeURIComponent(pid)}&select=id,name,seller_id,active,moderation_status,image_url,created_at`)))[0];
      if (!prod || !prod.seller_id || prod.active !== true || ['pending', 'rejected'].includes(String(prod.moderation_status || '').toLowerCase())) return res.status(404).json({ error: 'Produto ainda não está publicado' });
      let vendedor = prod.seller_id === user.id;
      if (!vendedor) {
        const perfil = (await json(await rest(`profiles?id=eq.${user.id}&select=role`)))[0];
        if (!perfil || !['admin', 'gestor'].includes(perfil.role)) return res.status(403).json({ error: 'Não autorizado' });
      } else if (!recente(prod.created_at, 10 * 60 * 1000)) return res.status(200).json({ ok: true, aviso: 'Produto antigo' });
      if (!(await reservarEvento('products', { id: prod.id }, 'community_push_notified_at')).length) return res.status(200).json({ ok: true, aviso: 'Já notificada' });
      const subs = await seguidores(prod.seller_id);
      const nome = await nomeCliente(prod.seller_id);
      const url = `/mercado/produto.html?id=${encodeURIComponent(prod.id)}`;
      return res.status(200).json({ ok: true, ...(await enviarAUtilizadores(subs, payloadSocial('produto', 'Novo produto de ' + (nome.username ? '@' + nome.username : nome.full_name || 'quem segues'), `${corta(prod.name || 'Produto novo', 100)} já está disponível no 3W.`, `produto-novo-${prod.id}`, url))) });
    }

    // Marco de popularidade: 5 unidades não canceladas vendidas; só avisa uma vez.
    if (tipo === 'venda_registada') {
      const numero = String(corpo.order_number || '').replace(/\D/g, '');
      if (!numero) return res.status(400).json({ error: 'Encomenda inválida' });
      const ord = (await json(await rest(`orders?order_number=eq.${numero}&select=id,created_at,buyer_id,customers(auth_user_id),order_items(product_id,quantity,products(id,name,seller_id,active,moderation_status))`)))[0];
      const comprador = ord && (ord.buyer_id || (ord.customers && ord.customers.auth_user_id));
      if (!ord || comprador !== user.id) return res.status(403).json({ error: 'Não autorizado' });
      if (!recente(ord.created_at, 10 * 60 * 1000)) return res.status(200).json({ ok: true, aviso: 'Encomenda antiga' });
      const items = ord.order_items || [];
      const produtos = [...new Map(items.map((i) => i.products).filter((p) => p && p.id && p.seller_id && p.active === true && !['pending', 'rejected'].includes(String(p.moderation_status || '').toLowerCase())).map((p) => [String(p.id), p])).values()];
      let avisos = 0;
      for (const prod of produtos) {
        let offset = 0, unidades = 0, pagina;
        do {
          const r = await rest(`order_items?product_id=eq.${encodeURIComponent(prod.id)}&select=quantity,orders!inner(status)&orders.status=neq.cancelado&limit=1000`, { headers: { Range: `${offset}-${offset + 999}` } });
          pagina = await json(r);
          unidades += pagina.reduce((s, x) => s + Math.max(0, Number(x.quantity) || 0), 0);
          offset += pagina.length;
        } while (pagina.length === 1000 && offset < 100000);
        if (unidades < 5) continue;
        if (!(await reservarEvento('products', { id: prod.id }, 'popular_push_notified_at')).length) continue;
        const audiencia = [...new Set([prod.seller_id, ...(await seguidores(prod.seller_id))])];
        const url = `/mercado/produto.html?id=${encodeURIComponent(prod.id)}`;
        const r = await enviarAUtilizadores(audiencia, payloadSocial('popular', 'Produto a vender muito!', `${corta(prod.name || 'Um produto', 90)} já ultrapassou 5 unidades vendidas.`, `produto-popular-${prod.id}`, url));
        avisos += r.enviados;
      }
      return res.status(200).json({ ok: true, avisos });
    }

    // Estado da encomenda -> cliente (só Admin/Gestor).
    if (tipo === 'estado_pedido') {
      const perfil = (await json(await rest(`profiles?id=eq.${user.id}&select=role`)))[0];
      if (!perfil || !['admin', 'gestor'].includes(perfil.role)) return res.status(403).json({ error: 'Não autorizado' });
      const id = corpo.order_id || '';
      const estado = corpo.status || '';
      if (!UUID.test(id) || !ESTADOS[estado]) return res.status(400).json({ error: 'Pedido inválido' });
      const ped = (await json(await rest(`orders?id=eq.${id}&select=id,order_number,customer_id,status,status_notified`)))[0];
      if (!ped) return res.status(404).json({ error: 'Encomenda não encontrada' });
      if (ped.status !== estado) return res.status(409).json({ error: 'O estado não coincide' });
      if (ped.status_notified === estado) return res.status(200).json({ ok: true, aviso: 'Já notificado' });
      await rest(`orders?id=eq.${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status_notified: estado }) });
      const cli = ped.customer_id ? (await json(await rest(`customers?id=eq.${ped.customer_id}&select=auth_user_id`)))[0] : null;
      if (!cli || !cli.auth_user_id) return res.status(200).json({ ok: true, aviso: 'Cliente sem conta' });
      const [titulo, fim] = ESTADOS[estado];
      return res.status(200).json({ ok: true, ...(await enviar(await doCliente(cli.auth_user_id), 'chat_push_subscriptions', {
        ...ICONES.estado, tipo: 'estado', title: titulo,
        body: `A tua encomenda #RD${ped.order_number} ${fim}`,
        tag: `pedido-${id}`, url: '/mercado/conta.html'
      })) });
    }

    return res.status(400).json({ error: 'Tipo desconhecido' });
  } catch (err) {
    console.error('notificar-evento: erro interno.');
    return res.status(500).json({ error: 'Erro interno' });
  }
}
