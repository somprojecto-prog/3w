// /api/notificar-social.js
// Push para novo seguidor e pedido de amizade. O servidor confirma a relação
// na base de dados antes de enviar; o cliente não escolhe o conteúdo nem o emissor.
import webpush from 'web-push';
import { origemValida, limite } from './_seguranca.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIPOS = {
  novo_seguidor: { tabela: 'follows', titulo: 'Começou a seguir-te', texto: 'está a seguir o teu perfil.' },
  pedido_amizade: { tabela: 'friendships', titulo: 'Novo pedido de amizade', texto: 'enviou-te um pedido de amizade.' }
};

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Método não permitido' }); }
  if (!origemValida(req)) return res.status(403).json({ error: 'Origem não permitida' });

  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return res.status(500).json({ error: 'Configuração do servidor incompleta' });

  try {
    const base = SUPABASE_URL.replace(/\/+$/, '');
    const admin = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` };
    const rest = (path, options = {}) => fetch(`${base}/rest/v1/${path}`, { ...options, headers: { ...admin, ...(options.headers || {}) } });
    const json = async (r) => r.ok ? r.json() : [];
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ error: 'Sem sessão' });
    const rUser = await fetch(`${base}/auth/v1/user`, { headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` } });
    if (!rUser.ok) return res.status(401).json({ error: 'Sessão inválida' });
    const user = await rUser.json();

    const body = req.body || {};
    if (!Object.prototype.hasOwnProperty.call(TIPOS, body.tipo)) return res.status(400).json({ error: 'Tipo inválido' });
    const tipo = TIPOS[body.tipo];
    const target = String(body.target_id || '');
    if (!tipo || !UUID.test(target) || target === user.id) return res.status(400).json({ error: 'Pedido inválido' });
    const limiteKey = `social:${body.tipo}:${user.id}:${target}`;
    if (!limite(limiteKey, 1, 5 * 60 * 1000)) return res.status(429).json({ error: 'Este alerta já foi enviado recentemente.' });

    let rel;
    if (body.tipo === 'novo_seguidor') {
      rel = await json(await rest(`follows?follower_id=eq.${user.id}&following_id=eq.${target}&select=created_at`));
    } else {
      rel = await json(await rest(`friendships?requester_id=eq.${user.id}&addressee_id=eq.${target}&status=eq.pending&select=created_at`));
    }
    if (!rel.length) return res.status(403).json({ error: 'A relação já não está activa ou não corresponde ao pedido.' });
    if (!rel[0].created_at || Date.now() - new Date(rel[0].created_at).getTime() > 5 * 60 * 1000) {
      return res.status(200).json({ ok: true, aviso: 'O acontecimento já não é recente.' });
    }

    // Reserva partilhada com o envio automático da base de dados (push-atividade-automatico.sql):
    // quem chegar primeiro envia, o outro vê que já foi enviado.
    const chave = body.tipo === 'novo_seguidor' ? `follow:${user.id}:${target}` : `friendship:${user.id}:${target}`;
    const rReserva = await rest(`user_notifications?event_key=eq.${encodeURIComponent(chave)}&push_sent_at=is.null`,
      { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify({ push_sent_at: new Date().toISOString() }) });
    if (rReserva.ok && !(await rReserva.json()).length) {
      const existe = await json(await rest(`user_notifications?event_key=eq.${encodeURIComponent(chave)}&select=id`));
      if (existe.length) return res.status(200).json({ ok: true, enviados: 0, aviso: 'Já notificado' });
    }

    const [subs, emissores] = await Promise.all([
      json(await rest(`chat_push_subscriptions?user_id=eq.${target}&select=id,endpoint,p256dh,auth`)),
      json(await rest(`customers?auth_user_id=eq.${user.id}&select=full_name,username`))
    ]);
    if (!subs.length) return res.status(200).json({ ok: true, enviados: 0, aviso: 'Sem dispositivos subscritos' });
    const emissor = emissores[0] || {};
    const nome = String(emissor.full_name || 'Um utilizador').slice(0, 50);
    const url = emissor.username ? `/mercado/perfil.html?u=${encodeURIComponent(emissor.username)}` : '/mercado/mensagens.html';
    const payload = JSON.stringify({
      title: tipo.titulo,
      body: `${nome} ${tipo.texto}`,
      tipo: body.tipo,
      icon: '/assets/notif-mensagem.png',
      badge: '/assets/badge-mensagem.png',
      tag: `${body.tipo}-${user.id}`,
      from: user.id,
      url
    });
    webpush.setVapidDetails('mailto:contacto@roquedigital.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    const expirados = [];
    const resultados = await Promise.allSettled(subs.map(s => webpush.sendNotification(
      { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
      { urgency: 'high', TTL: 2419200 }
    ).catch(err => { if (err && (err.statusCode === 404 || err.statusCode === 410)) expirados.push(s.id); throw err; })));
    if (expirados.length) await rest(`chat_push_subscriptions?id=in.(${expirados.join(',')})`, { method: 'DELETE' }).catch(() => {});
    const enviados = resultados.filter(r => r.status === 'fulfilled').length;
    return res.status(200).json({ ok: true, enviados, falhas: resultados.length - enviados });
  } catch (err) {
    console.error('notificar-social: erro interno.');
    return res.status(500).json({ error: 'Erro interno' });
  }
}
