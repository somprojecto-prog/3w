// /api/notificar-atividade.js
// Envia Push para uma notificação persistente criada em user_notifications.
// O webhook do Supabase autentica-se com PUSH_WEBHOOK_SECRET (segredo guardado
// no Supabase Vault e na Vercel; nunca colocar o valor no repositório).
import { timingSafeEqual } from 'node:crypto';
import webpush from 'web-push';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JANELA_MS = 15 * 60 * 1000;
const TTL_MAXIMO_SEGUNDOS = 2419200; // 28 dias, máximo documentado pelo FCM para Web.

function segredoValido(req, esperado) {
  const recebido = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!esperado || recebido.length < 32) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Método não permitido' }); }

  const { PUSH_WEBHOOK_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!PUSH_WEBHOOK_SECRET || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(500).json({ error: 'Configuração do servidor incompleta' });
  }
  if (!segredoValido(req, PUSH_WEBHOOK_SECRET)) return res.status(401).json({ error: 'Não autorizado' });

  try {
    const id = String((req.body && req.body.id) || '');
    if (!UUID.test(id)) return res.status(400).json({ error: 'Pedido inválido' });

    const base = SUPABASE_URL.replace(/\/+$/, '');
    const admin = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` };
    const rest = (path, options = {}) => fetch(`${base}/rest/v1/${path}`, { ...options, headers: { ...admin, ...(options.headers || {}) } });
    const json = async (r) => (r.ok ? r.json() : []);

    // Lê primeiro o evento. Só o reserva depois de confirmar que existe uma
    // subscrição ativa, para não marcar como enviado um evento sem dispositivo.
    const lidas = await json(await rest(
      `user_notifications?id=eq.${id}&select=id,recipient_id,actor_id,actor_name,kind,title,body,target_url,event_key,created_at,push_sent_at`
    ));
    const n = lidas[0];
    if (!n) return res.status(200).json({ ok: true, enviados: 0, aviso: 'Inexistente' });
    // Mensagens são enviadas pelo endpoint do chat, que pode repetir tentativas
    // falhadas. Evita dois endpoints a disputar a mesma reserva push_sent_at.
    if (n.kind === 'message') return res.status(200).json({ ok: true, enviados: 0, aviso: 'Mensagem tratada pelo endpoint do chat' });
    if (n.push_sent_at) return res.status(200).json({ ok: true, enviados: 0, aviso: 'Já enviada' });
    if (!n.created_at || Date.now() - new Date(n.created_at).getTime() > JANELA_MS) {
      return res.status(200).json({ ok: true, enviados: 0, aviso: 'Evento fora da janela de envio' });
    }

    const subs = await json(await rest(`chat_push_subscriptions?user_id=eq.${n.recipient_id}&select=id,endpoint,p256dh,auth`));
    if (!subs.length) return res.status(200).json({ ok: true, enviados: 0, aviso: 'Sem dispositivos subscritos' });

    // Para mensagens, coordenar também com o endpoint antigo do chat, que usa
    // chat_messages.push_sent_at como reserva idempotente.
    let msg = null;
    if (n.kind === 'message') {
      const msgId = String(n.event_key || '').split(':')[1] || '';
      if (!UUID.test(msgId)) return res.status(200).json({ ok: true, enviados: 0, aviso: 'Mensagem inválida' });
      const rc = await rest(`chat_messages?id=eq.${msgId}&push_sent_at=is.null`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({ push_sent_at: new Date().toISOString() })
      });
      if (!rc.ok) return res.status(500).json({ error: 'Não foi possível reservar a mensagem' });
      const linhas = await rc.json();
      if (!linhas.length) return res.status(200).json({ ok: true, enviados: 0, aviso: 'Mensagem já notificada' });
      msg = linhas[0];
    }

    // Compare-and-set: apenas um entre este webhook e um endpoint existente
    // pode reservar o registo e enviar o push.
    const rClaim = await rest(`user_notifications?id=eq.${id}&push_sent_at=is.null`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify({ push_sent_at: new Date().toISOString() })
    });
    if (!rClaim.ok) return res.status(500).json({ error: 'Não foi possível reservar a notificação' });
    if (!(await rClaim.json()).length) return res.status(200).json({ ok: true, enviados: 0, aviso: 'Já reservada' });

    const nome = String(n.actor_name || 'Alguém').slice(0, 50);
    let corpo;
    if (n.kind === 'message') {
      corpo = 'Enviou-te uma mensagem';
      if (msg && msg.kind === 'image') corpo = '📷 Foto';
      else if (msg && msg.kind === 'video') corpo = '🎥 Vídeo';
      else if (msg && msg.kind === 'product') corpo = '🛍️ ' + ((msg.product && msg.product.name) || 'Produto');
      // Evita expor o texto privado da mensagem no ecrã bloqueado.
    } else if (n.kind === 'video_comment') corpo = `${nome}: ${String(n.body || '').slice(0, 120)}`;
    else corpo = `${nome} ${String(n.body || 'interagiu contigo.').slice(0, 120)}`;

    const url = String(n.target_url || '/mercado/notificacoes.html');
    const payload = JSON.stringify({
      title: n.kind === 'message' ? nome : String(n.title || 'Nova atividade').slice(0, 80),
      body: corpo,
      tipo: n.kind === 'message' ? 'mensagem' : (n.kind === 'follow' ? 'novo_seguidor' : (n.kind === 'friend_request' ? 'pedido_amizade' : (n.kind === 'sale' || n.kind === 'order_status' ? 'pedido' : 'atividade'))),
      from: n.kind === 'message' ? (n.actor_id || '') : undefined,
      icon: n.kind === 'message' ? '/assets/notif-mensagem.png' : '/assets/notif-conta.png',
      badge: n.kind === 'message' ? '/assets/badge-mensagem.png' : '/assets/badge-notificacao.png',
      tag: `atividade-${n.id}`,
      url: url.startsWith('/') ? url : '/mercado/notificacoes.html'
    });

    webpush.setVapidDetails('mailto:contacto@roquedigital.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    const expirados = [];
    const resultados = await Promise.allSettled(subs.map((s) => webpush.sendNotification(
      { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
      { urgency: 'high', TTL: TTL_MAXIMO_SEGUNDOS }
    ).catch((err) => { if (err && (err.statusCode === 404 || err.statusCode === 410)) expirados.push(s.id); throw err; })));
    if (expirados.length) await rest(`chat_push_subscriptions?id=in.(${expirados.join(',')})`, { method: 'DELETE' }).catch(() => {});
    const enviados = resultados.filter((r) => r.status === 'fulfilled').length;
    return res.status(200).json({ ok: true, enviados, falhas: resultados.length - enviados });
  } catch (err) {
    console.error('notificar-atividade: erro interno.');
    return res.status(500).json({ error: 'Erro interno' });
  }
}
