// /api/notificar-evento.js
//
// Notificações push de vários tipos (mesmas variáveis de ambiente da Vercel
// que já usa /api/notificar-pedido):
//   conta_nova     -> avisa o painel (gestores) quando um cliente cria conta
//   avaliacao_nova -> avisa o painel quando um cliente avalia um produto
//   estado_pedido  -> avisa o CLIENTE quando o gestor muda o estado da encomenda
//   produto_novo   -> avisa o painel (gestores) quando um produto fica em análise
//
// Segurança: todos os pedidos exigem sessão iniciada e só avisam sobre coisas
// que a própria pessoa fez (ou, no estado da encomenda, só Admin/Gestor).
// Cada acontecimento só é notificado uma vez.

import webpush from 'web-push';
import { origemValida, limite } from './_seguranca.js';
import { claimActivityPush } from './_activity-push.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ICONES = {
  conta:     { icon: '/assets/notif-conta.png',     badge: '/assets/badge-conta.png' },
  avaliacao: { icon: '/assets/notif-avaliacao.png', badge: '/assets/badge-avaliacao.png' },
  estado:    { icon: '/assets/notif-encomenda.png', badge: '/assets/badge-encomenda.png' },
  produto:   { icon: '/assets/notif-encomenda.png', badge: '/assets/badge-encomenda.png' }
};

const ESTADOS = {
  confirmado:    ['Encomenda confirmada', 'foi confirmada. Já estamos a tratar dela!'],
  em_preparacao: ['Encomenda em preparação', 'está a ser preparada.'],
  enviado:       ['Encomenda a caminho', 'já foi enviada.'],
  entregue:      ['Encomenda entregue', 'foi entregue. Obrigado pela compra!'],
  cancelado:     ['Encomenda cancelada', 'foi cancelada.']
};

const corta = (t, n) => { t = String(t == null ? '' : t); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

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
  const rest = (caminho, opcoes = {}) =>
    fetch(`${base}/rest/v1/${caminho}`, { ...opcoes, headers: { ...admin, ...(opcoes.headers || {}) } });
  const json = async (r) => (r.ok ? r.json() : []);
  const reservar = async (caminho, campos) => {
    const r = await rest(caminho, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify(campos)
    });
    return json(r);
  };

  async function enviar(subs, tabela, payload) {
    if (!subs.length) return { enviados: 0, falhas: 0 };
    webpush.setVapidDetails('mailto:contacto@roquedigital.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    const dados = JSON.stringify(payload);
    const expirados = [];
    const resultados = await Promise.allSettled(
      subs.map((s) =>
        webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, dados, { urgency: 'high', TTL: 2419200 })
          .catch((err) => {
            if (err && (err.statusCode === 404 || err.statusCode === 410)) expirados.push(s.id);
            throw err;
          })
      )
    );
    if (expirados.length) {
      await rest(`${tabela}?id=in.(${expirados.join(',')})`, { method: 'DELETE' }).catch(() => {});
    }
    const enviados = resultados.filter((r) => r.status === 'fulfilled').length;
    return { enviados, falhas: resultados.length - enviados };
  }

  const gestores = async () => json(await rest('push_subscriptions?select=id,endpoint,p256dh,auth'));
  const doCliente = async (uid) =>
    json(await rest(`chat_push_subscriptions?user_id=eq.${uid}&select=id,endpoint,p256dh,auth`));

  try {
    // Quem está a pedir?
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ error: 'Sem sessão' });
    const rUser = await fetch(`${base}/auth/v1/user`, {
      headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` }
    });
    if (!rUser.ok) return res.status(401).json({ error: 'Sessão inválida' });
    const user = await rUser.json();
    if (!limite(`${'notificar-evento'}:${user.id}`, 30, 60000)) return res.status(429).json({ error: 'Muitos pedidos. Espera um minuto.' });

    const corpo = req.body || {};
    const tipo = corpo.tipo;

    /* ---------- Nova conta de cliente -> gestores ---------- */
    if (tipo === 'conta_nova') {
      const linhas = await reservar(
        `customers?auth_user_id=eq.${user.id}&welcome_notified_at=is.null`,
        { welcome_notified_at: new Date().toISOString() }
      );
      if (!linhas.length) return res.status(200).json({ ok: true, aviso: 'Já notificada' });
      const c = linhas[0];
      const r = await enviar(await gestores(), 'push_subscriptions', {
        ...ICONES.conta, tipo: 'conta',
        title: 'Nova conta de cliente',
        body: `${corta(c.full_name || 'Cliente', 60)}${c.email ? '\n' + corta(c.email, 80) : ''}`,
        tag: `conta-${user.id}`, url: '/manager/dashboard.html'
      });
      return res.status(200).json({ ok: true, ...r });
    }

    /* ---------- Nova avaliação -> gestores ---------- */
    if (tipo === 'avaliacao_nova') {
      const id = corpo.review_id || '';
      if (!UUID.test(id)) return res.status(400).json({ error: 'Avaliação inválida' });
      const rev = (await json(await rest(`product_reviews?id=eq.${id}&select=id,product_id,customer_id,rating,comment`)))[0];
      if (!rev) return res.status(404).json({ error: 'Avaliação não encontrada' });
      const cli = (await json(await rest(`customers?id=eq.${rev.customer_id}&select=auth_user_id,full_name`)))[0];
      if (!cli || cli.auth_user_id !== user.id) return res.status(403).json({ error: 'Não autorizado' });
      const reservada = await reservar(`product_reviews?id=eq.${id}&push_sent_at=is.null`, { push_sent_at: new Date().toISOString() });
      if (!reservada.length) return res.status(200).json({ ok: true, aviso: 'Já notificada' });

      let produto = 'um produto';
      try {
        const p = (await json(await rest(`products?id=eq.${encodeURIComponent(rev.product_id)}&select=name`)))[0];
        if (p && p.name) produto = p.name;
      } catch (e) {}
      const estrelas = Math.max(1, Math.min(5, Number(rev.rating) || 0));
      const r = await enviar(await gestores(), 'push_subscriptions', {
        ...ICONES.avaliacao, tipo: 'avaliacao',
        title: `Nova avaliação ${'★'.repeat(estrelas)}${'☆'.repeat(5 - estrelas)}`,
        body: `${corta(cli.full_name || 'Cliente', 40)} avaliou ${corta(produto, 50)}${rev.comment ? '\n“' + corta(rev.comment, 100) + '”' : ''}`,
        tag: `avaliacao-${id}`, url: '/manager/dashboard.html'
      });
      return res.status(200).json({ ok: true, ...r });
    }

    /* ---------- Produto novo para analisar -> gestores ---------- */
    if (tipo === 'produto_novo') {
      const pid = String(corpo.product_id || '');
      if (!pid || pid.length > 64) return res.status(400).json({ error: 'Produto inválido' });
      const prod = (await json(await rest(`products?id=eq.${encodeURIComponent(pid)}&select=id,name,price,seller_id,moderation_status,created_at`)))[0];
      if (!prod) return res.status(404).json({ error: 'Produto não encontrado' });
      if (prod.seller_id !== user.id) return res.status(403).json({ error: 'Não autorizado' });
      if (prod.moderation_status !== 'pending') return res.status(200).json({ ok: true, aviso: 'Não precisa de análise' });
      if (Date.now() - new Date(prod.created_at).getTime() > 3 * 60 * 1000) {
        return res.status(200).json({ ok: true, aviso: 'Produto antigo' });
      }
      const vend = (await json(await rest(`customers?auth_user_id=eq.${user.id}&select=full_name`)))[0] || {};
      const preco = Number(prod.price);
      const r = await enviar(await gestores(), 'push_subscriptions', {
        ...ICONES.produto, tipo: 'produto',
        title: 'Produto novo para analisar',
        body: `${corta(prod.name || 'Produto', 60)}${isFinite(preco) ? ' — ' + preco : ''}\npor ${corta(vend.full_name || 'Vendedor', 40)}`,
        tag: `produto-${prod.id}`, url: '/manager/dashboard.html'
      });
      return res.status(200).json({ ok: true, ...r });
    }

    /* ---------- Estado da encomenda -> cliente (só Admin/Gestor) ---------- */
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

      const coordinated = await claimActivityPush(rest, `order_status:${id}:${estado}`);
      if (coordinated.present && !coordinated.claimed) return res.status(200).json({ ok: true, enviados: 0, aviso: 'O estado já está reservado para envio automático.' });

      await rest(`orders?id=eq.${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status_notified: estado })
      });

      const cli = ped.customer_id
        ? (await json(await rest(`customers?id=eq.${ped.customer_id}&select=auth_user_id`)))[0]
        : null;
      if (!cli || !cli.auth_user_id) return res.status(200).json({ ok: true, aviso: 'Cliente sem conta' });

      const [titulo, fim] = ESTADOS[estado];
      const r = await enviar(await doCliente(cli.auth_user_id), 'chat_push_subscriptions', {
        ...ICONES.estado, tipo: 'estado',
        title: titulo,
        body: `A tua encomenda #RD${ped.order_number} ${fim}`,
        tag: `pedido-${id}`, url: '/mercado/conta.html'
      });
      return res.status(200).json({ ok: true, ...r });
    }

    return res.status(400).json({ error: 'Tipo desconhecido' });
  } catch (err) {
    console.error('notificar-evento: erro interno.');
    return res.status(500).json({ error: 'Erro interno' });
  }
}
