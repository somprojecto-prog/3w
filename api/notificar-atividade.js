// /api/notificar-atividade.js
// Push para TODA a atividade (mensagens, seguidores, pedidos de amizade, gostos e comentários nos vídeos...).
// Sai do servidor no momento em que a notificação é criada na base de dados, por isso não depende
// do telemóvel de quem fez a ação estar aberto. Os endpoints antigos continuam a funcionar e
// partilham a mesma "reserva" (push_sent_at), por isso nunca chega o mesmo aviso duas vezes.
//
// É chamado pelo Supabase (gatilho em user_notifications, ver supabase/push-atividade-automatico.sql)
// logo que a notificação é criada — por isso o aviso sai mesmo que a pessoa esteja dias sem abrir o site.
// O pedido só leva o id da notificação: o conteúdo, o destinatário e o limite de tempo vêm da base de dados,
// e cada notificação só pode gerar um push (push_sent_at).
import webpush from 'web-push';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JANELA_MS = 15 * 60 * 1000;

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Método não permitido' }); }

  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return res.status(500).json({ error: 'Configuração do servidor incompleta' });

  try {
    const id = String((req.body && req.body.id) || '');
    if (!UUID.test(id)) return res.status(400).json({ error: 'Pedido inválido' });

    const base = SUPABASE_URL.replace(/\/+$/, '');
    const admin = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` };
    const rest = (path, options = {}) => fetch(`${base}/rest/v1/${path}`, { ...options, headers: { ...admin, ...(options.headers || {}) } });
    const json = async (r) => (r.ok ? r.json() : []);

    // "Reserva" a notificação: só o primeiro pedido consegue marcá-la como enviada.
    const desde = new Date(Date.now() - JANELA_MS).toISOString();
    const reservadas = await json(await rest(
      `user_notifications?id=eq.${id}&push_sent_at=is.null&created_at=gte.${encodeURIComponent(desde)}`
      + '&select=id,recipient_id,actor_id,actor_name,kind,title,body,target_url,event_key',
      { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify({ push_sent_at: new Date().toISOString() }) }
    ));
    const n = reservadas[0];
    if (!n) return res.status(200).json({ ok: true, enviados: 0, aviso: 'Já enviada, expirada ou inexistente' });

    // Mensagens: a reserva é feita na própria mensagem (a mesma que o endpoint do chat usa).
    let msg = null;
    if (n.kind === 'message') {
      const msgId = String(n.event_key || '').split(':')[1] || '';
      if (!UUID.test(msgId)) return res.status(200).json({ ok: true, enviados: 0, aviso: 'Mensagem inválida' });
      const rc = await rest(`chat_messages?id=eq.${msgId}&push_sent_at=is.null`,
        { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify({ push_sent_at: new Date().toISOString() }) });
      if (rc.ok) {
        const linhas = await rc.json();
        if (!linhas.length) return res.status(200).json({ ok: true, enviados: 0, aviso: 'Mensagem já notificada' });
        msg = linhas[0];
      }
    }

    const subs = await json(await rest(`chat_push_subscriptions?user_id=eq.${n.recipient_id}&select=id,endpoint,p256dh,auth`));
    if (!subs.length) return res.status(200).json({ ok: true, enviados: 0, aviso: 'Sem dispositivos subscritos' });

    const nome = String(n.actor_name || 'Alguém').slice(0, 50);
    let corpo;
    if (n.kind === 'message') {
      corpo = 'Enviou-te uma mensagem';
      if (msg && msg.kind === 'image') corpo = '📷 Foto';
      else if (msg && msg.kind === 'video') corpo = '🎥 Vídeo';
      else if (msg && msg.kind === 'product') corpo = '🛍️ ' + ((msg.product && msg.product.name) || 'Produto');
      else if (n.body) corpo = String(n.body).slice(0, 120);
    } else if (n.kind === 'video_comment') corpo = `${nome}: ${String(n.body || '').slice(0, 120)}`;
    else corpo = `${nome} ${String(n.body || 'interagiu contigo.').slice(0, 120)}`;
    const url = String(n.target_url || '/mercado/notificacoes.html');
    const payload = JSON.stringify({
      title: n.kind === 'message' ? nome : String(n.title || 'Nova atividade').slice(0, 80),
      body: corpo,
      tipo: n.kind === 'message' ? 'mensagem' : (n.kind === 'follow' ? 'novo_seguidor' : (n.kind === 'friend_request' ? 'pedido_amizade' : 'atividade')),
      from: n.kind === 'message' ? (n.actor_id || '') : undefined,
      icon: n.kind === 'message' ? '/assets/notif-mensagem.png' : '/assets/notif-conta.png',
      badge: n.kind === 'message' ? '/assets/badge-mensagem.png' : '/assets/badge-notificacao.png',
      tag: `atividade-${n.id}`, // um aviso por acontecimento: nada se perde se estiveres dias sem abrir
      url: url.startsWith('/') ? url : '/mercado/notificacoes.html'
    });

    webpush.setVapidDetails('mailto:contacto@roquedigital.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    const expirados = [];
    const resultados = await Promise.allSettled(subs.map((s) => webpush.sendNotification(
      { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
      { urgency: 'high', TTL: 2419200 }
    ).catch((err) => { if (err && (err.statusCode === 404 || err.statusCode === 410)) expirados.push(s.id); throw err; })));
    if (expirados.length) await rest(`chat_push_subscriptions?id=in.(${expirados.join(',')})`, { method: 'DELETE' }).catch(() => {});
    const enviados = resultados.filter((r) => r.status === 'fulfilled').length;
    return res.status(200).json({ ok: true, enviados, falhas: resultados.length - enviados });
  } catch (err) {
    console.error('notificar-atividade: erro interno.');
    return res.status(500).json({ error: 'Erro interno' });
  }
}
