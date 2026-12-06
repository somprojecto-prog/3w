// /api/notificar-mensagem.js
//
// Envia uma notificação push ao destinatário de uma mensagem do chat.
// Usa as mesmas variáveis de ambiente da Vercel que já existem para
// /api/notificar-pedido (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, SUPABASE_URL,
// SUPABASE_SERVICE_ROLE_KEY). Não é preciso configurar nada de novo.
//
// Segurança: só aceita pedidos de quem tem sessão iniciada, e só notifica
// mensagens que essa própria pessoa enviou (e uma única vez por mensagem).

import webpush from 'web-push';
import { origemValida, limite } from './_seguranca.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  try {
    const base = SUPABASE_URL.replace(/\/+$/, '');
    const admin = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` };

    // 1) Quem está a pedir?
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ error: 'Sem sessão' });
    const rUser = await fetch(`${base}/auth/v1/user`, {
      headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` }
    });
    if (!rUser.ok) return res.status(401).json({ error: 'Sessão inválida' });
    const user = await rUser.json();
    if (!limite(`${'notificar-mensagem'}:${user.id}`, 30, 60000)) return res.status(429).json({ error: 'Muitos pedidos. Espera um minuto.' });

    // 2) A mensagem existe, é desta pessoa e é recente?
    const messageId = (req.body && req.body.message_id) || '';
    if (!UUID.test(messageId)) return res.status(400).json({ error: 'Mensagem inválida' });

    const rMsg = await fetch(`${base}/rest/v1/chat_messages?id=eq.${messageId}&select=*`, { headers: admin });
    const msgs = rMsg.ok ? await rMsg.json() : [];
    const msg = msgs[0];
    if (!msg) return res.status(404).json({ error: 'Mensagem não encontrada' });
    if (msg.sender_id !== user.id) return res.status(403).json({ error: 'Não autorizado' });
    if (Date.now() - new Date(msg.created_at).getTime() > 2 * 60 * 1000) {
      return res.status(200).json({ ok: true, aviso: 'Mensagem antiga' });
    }

    // 3) Reservar o envio (só uma notificação por mensagem)
    const rClaim = await fetch(`${base}/rest/v1/chat_messages?id=eq.${messageId}&push_sent_at=is.null`, {
      method: 'PATCH',
      headers: { ...admin, 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify({ push_sent_at: new Date().toISOString() })
    });
    const claimed = rClaim.ok ? await rClaim.json() : [];
    if (!claimed.length) return res.status(200).json({ ok: true, aviso: 'Já notificada' });

    // 4) Telemóveis do destinatário
    const rSubs = await fetch(
      `${base}/rest/v1/chat_push_subscriptions?user_id=eq.${msg.receiver_id}&select=id,endpoint,p256dh,auth`,
      { headers: admin }
    );
    const subs = rSubs.ok ? await rSubs.json() : [];
    if (!subs.length) return res.status(200).json({ ok: true, enviados: 0 });

    // 5) Nome e foto de quem enviou
    const rCli = await fetch(`${base}/rest/v1/customers?auth_user_id=eq.${user.id}&select=full_name,avatar_url`, { headers: admin });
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
      badge: '/assets/badge-mensagem.png',
      // Uma tag por mensagem: com a tag do remetente, o browser substituía o aviso anterior.
      tag: `msg-${messageId}`,
      from: user.id,
      url: `/mercado/mensagens.html?com=${user.id}`
    });

    const expirados = [];
    const resultados = await Promise.allSettled(
      subs.map((s) =>
        webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { urgency: 'high', TTL: 86400 })
          .catch((err) => {
            if (err && (err.statusCode === 404 || err.statusCode === 410)) expirados.push(s.id);
            throw err;
          })
      )
    );

    if (expirados.length) {
      await fetch(`${base}/rest/v1/chat_push_subscriptions?id=in.(${expirados.join(',')})`, { method: 'DELETE', headers: admin }).catch(() => {});
    }

    const enviados = resultados.filter((r) => r.status === 'fulfilled').length;
    return res.status(200).json({ ok: true, enviados, falhas: resultados.length - enviados });
  } catch (err) {
    console.error('notificar-mensagem: erro interno.');
    return res.status(500).json({ error: 'Erro interno' });
  }
}
