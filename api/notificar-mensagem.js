// /api/notificar-mensagem.js
// Envia um Push ao destinatário de uma mensagem do chat.
// A mensagem só fica marcada como enviada depois de todos os endpoints activos
// aceitarem o Push; falhas libertam a reserva para que o cliente possa repetir.
import webpush from 'web-push';
import { origemValida, limite } from './_seguranca.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CLAIM_STALE_MS = 60 * 1000;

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

  let base = '';
  let admin = null;
  let messageId = '';
  let claimTime = null;
  let libertarReserva = async () => {};

  try {
    base = SUPABASE_URL.replace(/\/+$/, '');
    admin = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` };

    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ error: 'Sem sessão' });
    const rUser = await fetch(`${base}/auth/v1/user`, {
      headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` }
    });
    if (!rUser.ok) return res.status(401).json({ error: 'Sessão inválida' });
    const user = await rUser.json();
    if (!limite(`notificar-mensagem:${user.id}`, 30, 60000)) {
      return res.status(429).json({ error: 'Muitos pedidos. Espera um minuto.' });
    }

    messageId = String((req.body && req.body.message_id) || '');
    if (!UUID.test(messageId)) return res.status(400).json({ error: 'Mensagem inválida' });

    const rMsg = await fetch(
      `${base}/rest/v1/chat_messages?id=eq.${messageId}&select=id,sender_id,receiver_id,created_at,kind,body,product,push_sent_at,push_claimed_at`,
      { headers: admin }
    );
    if (!rMsg.ok) return res.status(502).json({ error: 'Não foi possível consultar a mensagem' });
    const msgs = await rMsg.json();
    const msg = msgs[0];
    if (!msg) return res.status(404).json({ error: 'Mensagem não encontrada' });
    if (msg.sender_id !== user.id) return res.status(403).json({ error: 'Não autorizado' });
    if (Date.now() - new Date(msg.created_at).getTime() > 2 * 60 * 1000) {
      return res.status(200).json({ ok: true, aviso: 'Mensagem antiga' });
    }
    if (msg.push_sent_at) return res.status(200).json({ ok: true, enviados: 0, aviso: 'Já notificada' });

    const rSubs = await fetch(
      `${base}/rest/v1/chat_push_subscriptions?user_id=eq.${msg.receiver_id}&select=id,endpoint,p256dh,auth`,
      { headers: admin }
    );
    if (!rSubs.ok) return res.status(502).json({ error: 'Não foi possível consultar os dispositivos do destinatário' });
    const subs = await rSubs.json();
    if (!subs.length) return res.status(200).json({ ok: true, enviados: 0, aviso: 'Sem dispositivos subscritos' });

    const agora = new Date().toISOString();
    const expiracaoReserva = new Date(Date.now() - CLAIM_STALE_MS).toISOString();
    const claimQuery = new URLSearchParams({
      id: `eq.${messageId}`,
      push_sent_at: 'is.null',
      or: `(push_claimed_at.is.null,push_claimed_at.lt.${expiracaoReserva})`
    });
    const rClaim = await fetch(`${base}/rest/v1/chat_messages?${claimQuery.toString()}`, {
      method: 'PATCH',
      headers: { ...admin, 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify({ push_claimed_at: agora })
    });
    if (!rClaim.ok) return res.status(502).json({ error: 'Não foi possível reservar o envio' });
    const claimed = await rClaim.json();
    if (!claimed.length) {
      return res.status(202).json({ ok: true, pending: true, aviso: 'Envio em curso' });
    }
    claimTime = claimed[0].push_claimed_at || agora;

    libertarReserva = async () => {
      if (!claimTime || !messageId) return;
      const tokenReserva = claimTime;
      claimTime = null;
      const q = new URLSearchParams({ id: `eq.${messageId}`, push_claimed_at: `eq.${tokenReserva}` });
      await fetch(`${base}/rest/v1/chat_messages?${q.toString()}`, {
        method: 'PATCH',
        headers: { ...admin, 'Content-Type': 'application/json' },
        body: JSON.stringify({ push_claimed_at: null })
      }).catch(() => {});
    };

    const rCli = await fetch(
      `${base}/rest/v1/customers?auth_user_id=eq.${user.id}&select=full_name,avatar_url`,
      { headers: admin }
    );
    const cli = (rCli.ok ? await rCli.json() : [])[0] || {};
    const nome = cli.full_name || 'Nova mensagem';

    let corpo = 'Enviou-te uma mensagem';
    if (msg.kind === 'image') corpo = '📷 Foto';
    else if (msg.kind === 'video') corpo = '🎥 Vídeo';
    else if (msg.kind === 'product') corpo = '🛍️ ' + ((msg.product && msg.product.name) || 'Produto');
    else if (msg.body) corpo = msg.body.length > 120 ? msg.body.slice(0, 117) + '…' : msg.body;

    webpush.setVapidDetails('mailto:contacto@roquedigital.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    const payload = JSON.stringify({
      title: nome,
      body: corpo,
      tipo: 'mensagem',
      icon: '/assets/notif-mensagem.png',
      image: cli.avatar_url || '/assets/notif-mensagem.png',
      badge: '/assets/badge-mensagem.png',
      tag: `msg-${user.id}`,
      from: user.id,
      url: `/mercado/mensagens.html?com=${user.id}`
    });

    const expirados = [];
    const resultados = await Promise.allSettled(subs.map((s) =>
      webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        payload,
        { urgency: 'high', TTL: 2419200 }
      ).catch((err) => {
        if (err && (err.statusCode === 404 || err.statusCode === 410)) expirados.push(s.id);
        throw err;
      })
    ));

    if (expirados.length) {
      await fetch(`${base}/rest/v1/chat_push_subscriptions?id=in.(${expirados.join(',')})`, {
        method: 'DELETE', headers: admin
      }).catch(() => {});
    }

    const enviados = resultados.filter((r) => r.status === 'fulfilled').length;
    const falhas = resultados.length - enviados;
    if (falhas > 0 || enviados === 0) {
      await libertarReserva();
      return res.status(503).json({ ok: false, enviados, falhas, error: 'O serviço Push não aceitou todos os envios.' });
    }

    const horaEnvio = new Date().toISOString();
    const finishQuery = new URLSearchParams({
      id: `eq.${messageId}`,
      push_claimed_at: `eq.${claimTime}`,
      push_sent_at: 'is.null'
    });
    const rFinish = await fetch(`${base}/rest/v1/chat_messages?${finishQuery.toString()}`, {
      method: 'PATCH',
      headers: { ...admin, 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify({ push_sent_at: horaEnvio, push_claimed_at: null })
    });
    if (!rFinish.ok) {
      await libertarReserva();
      return res.status(503).json({ ok: false, enviados, falhas: 0, error: 'Push aceite, mas não foi possível confirmar o registo.' });
    }
    const finalizadas = await rFinish.json();
    claimTime = null;
    if (!finalizadas.length) return res.status(202).json({ ok: true, pending: true, enviados });
    return res.status(200).json({ ok: true, enviados, falhas: 0 });
  } catch (err) {
    try { await libertarReserva(); } catch (e) {}
    console.error('notificar-mensagem: erro interno.');
    return res.status(500).json({ error: 'Erro interno' });
  }
}
