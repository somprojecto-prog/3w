// /api/notificar-teste.js
//
// Envia uma notificação de TESTE para os telemóveis da própria pessoa que
// pediu (ou, com alvo "manager", para os aparelhos do painel — só Admin/Gestor).
// Devolve o resultado detalhado para a página /mercado/teste-notificacoes.html
// mostrar o que está a falhar.

import webpush from 'web-push';
import { origemValida, limite } from './_seguranca.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método não permitido' });
  }

  if (!origemValida(req)) return res.status(403).json({ error: 'Origem não permitida' });

  const env = process.env;
  const faltam = ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'].filter((k) => !env[k]);
  if (faltam.length) {
    console.error('notificar-teste: variáveis em falta:', faltam.join(', '));
    return res.status(500).json({ error: 'Configuração do servidor incompleta', faltam });
  }

  try {
    const base = env.SUPABASE_URL.replace(/\/+$/, '');
    const admin = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
    const rest = (c) => fetch(`${base}/rest/v1/${c}`, { headers: admin });
    const json = async (r) => (r.ok ? r.json() : []);

    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ error: 'Sem sessão' });
    const rUser = await fetch(`${base}/auth/v1/user`, {
      headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` }
    });
    if (!rUser.ok) return res.status(401).json({ error: 'Sessão inválida' });
    const user = await rUser.json();
    if (!limite(`${'notificar-teste'}:${user.id}`, 30, 60000)) return res.status(429).json({ error: 'Muitos pedidos. Espera um minuto.' });

    const manager = (req.body && req.body.alvo) === 'manager';
    if (manager) {
      const perfil = (await json(await rest(`profiles?id=eq.${user.id}&select=role`)))[0];
      if (!perfil || !['admin', 'gestor'].includes(perfil.role)) return res.status(403).json({ error: 'Não autorizado' });
    }

    if (req.body && req.body.acao === 'remover_endpoint') {
      const endpoint = String(req.body.endpoint || '');
      if (!/^https:\/\//i.test(endpoint) || endpoint.length > 4096) return res.status(400).json({ error: 'Subscrição inválida' });
      const filtro = manager
        ? `push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`
        : `chat_push_subscriptions?user_id=eq.${user.id}&endpoint=eq.${encodeURIComponent(endpoint)}`;
      const apagada = await fetch(`${base}/rest/v1/${filtro}`, { method: 'DELETE', headers: { ...admin, Prefer: 'return=representation' } });
      if (!apagada.ok) {
        const detalhe = (await apagada.text().catch(() => '')).slice(0, 200);
        console.error('notificar-teste: falha ao remover subscrição antiga:', apagada.status, detalhe);
        return res.status(500).json({ error: 'Não foi possível remover a subscrição antiga do servidor.' });
      }
      const removidas = await apagada.json().catch(() => []);
      return res.status(200).json({ ok: true, removidas: removidas.length });
    }

    let subs;
    if (manager) {
      subs = await json(await rest('push_subscriptions?select=id,endpoint,p256dh,auth'));
    } else {
      subs = await json(await rest(`chat_push_subscriptions?user_id=eq.${user.id}&select=id,endpoint,p256dh,auth`));
    }
    if (!subs.length) return res.status(200).json({ ok: true, subs: 0, enviados: 0, falhas: 0, erros: [] });

    webpush.setVapidDetails('mailto:contacto@roquedigital.com', env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
    const payload = JSON.stringify(manager
      ? { tipo: 'teste', title: 'Teste do 3W Manager', body: 'Se estás a ver isto, as notificações do painel funcionam ✅', icon: '/assets/notif-conta.png', badge: '/assets/badge-conta.png', tag: 'teste', url: '/manager/dashboard.html' }
      : { tipo: 'teste', title: 'Teste do 3W', body: 'Se estás a ver isto, as notificações funcionam ✅', icon: '/assets/notif-mensagem.png', badge: '/assets/badge-mensagem.png', tag: 'teste', url: '/mercado/' });

    const erros = [];
    const expirados = [];
    const resultados = await Promise.allSettled(subs.map((s) =>
      webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { urgency: 'high', TTL: 600 })
        .catch((err) => {
          if (err && (err.statusCode === 404 || err.statusCode === 410)) expirados.push(s.id);
          erros.push({ status: err && err.statusCode, corpo: String((err && err.body) || (err && err.message) || '').slice(0, 160) });
          throw err;
        })));
    if (expirados.length) {
      const tabela = manager ? 'push_subscriptions' : 'chat_push_subscriptions';
      await fetch(`${base}/rest/v1/${tabela}?id=in.(${expirados.join(',')})`, { method: 'DELETE', headers: admin }).catch(() => {});
    }
    const enviados = resultados.filter((r) => r.status === 'fulfilled').length;
    return res.status(200).json({ ok: true, subs: subs.length, enviados, falhas: subs.length - enviados, erros, expirados: expirados.length });
  } catch (err) {
    console.error('notificar-teste: erro interno.', err && (err.stack || err));
    return res.status(500).json({ error: 'Erro interno; consulta os logs de Functions na Vercel.' });
  }
}
