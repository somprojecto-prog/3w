// /api/notificar-venda.js
//
// Quando alguém faz uma compra, avisa o VENDEDOR com uma notificação push
// que abre a página "Vendas e pedidos". Usa as mesmas variáveis de ambiente
// que já existem na Vercel (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, SUPABASE_URL,
// SUPABASE_SERVICE_ROLE_KEY) — não é preciso configurar nada de novo.
//
// Segurança: só aceita quem tem sessão iniciada, só para uma encomenda feita
// por essa pessoa nos últimos 10 minutos.

import webpush from 'web-push';
import { origemValida, limite } from './_seguranca.js';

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
    const rUser = await fetch(`${base}/auth/v1/user`, { headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` } });
    if (!rUser.ok) return res.status(401).json({ error: 'Sessão inválida' });
    const user = await rUser.json();
    if (!limite(`${'notificar-venda'}:${user.id}`, 30, 60000)) return res.status(429).json({ error: 'Muitos pedidos. Espera um minuto.' });

    // 2) A encomenda existe, é desta pessoa e é recente?
    const num = String((req.body && req.body.orderNumber) || '').replace(/\D/g, '');
    if (!num) return res.status(400).json({ error: 'Pedido inválido' });
    const rOrd = await fetch(
      `${base}/rest/v1/orders?order_number=eq.${num}&select=id,created_at,total,seller_id,buyer_id,buyer_name,customers(auth_user_id),order_items(quantity,products(name))`,
      { headers: admin }
    );
    const ord = rOrd.ok ? (await rOrd.json())[0] : null;
    if (!ord) return res.status(404).json({ error: 'Pedido não encontrado' });
    const dono = ord.buyer_id || (ord.customers && ord.customers.auth_user_id);
    if (dono !== user.id) return res.status(403).json({ error: 'Não autorizado' });
    if (Date.now() - new Date(ord.created_at).getTime() > 10 * 60 * 1000) return res.status(403).json({ error: 'Pedido demasiado antigo' });
    if (!ord.seller_id) return res.status(200).json({ ok: true, aviso: 'Encomenda do 3W (sem vendedor)' });

    // 3) Telemóveis do vendedor
    const rSubs = await fetch(`${base}/rest/v1/chat_push_subscriptions?user_id=eq.${ord.seller_id}&select=id,endpoint,p256dh,auth`, { headers: admin });
    const subs = rSubs.ok ? await rSubs.json() : [];
    if (!subs.length) return res.status(200).json({ ok: true, enviados: 0, aviso: 'O vendedor não tem notificações ativadas' });

    const rClaim = await fetch(`${base}/rest/v1/orders?id=eq.${ord.id}&seller_push_notified_at=is.null`, {
      method: 'PATCH',
      headers: { ...admin, 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify({ seller_push_notified_at: new Date().toISOString() })
    });
    const claimed = rClaim.ok ? await rClaim.json() : [];
    if (!claimed.length) return res.status(200).json({ ok: true, aviso: 'Venda já notificada' });

    // 4) Mensagem
    const corta = (t, n) => { t = String(t == null ? '' : t); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
    const nome = corta(ord.buyer_name || 'Um cliente', 40);
    const itens = (ord.order_items || []).map((i) => `${(i.products && i.products.name) || 'Produto'} ×${i.quantity}`).join(', ');
    const total = Number(ord.total || 0).toLocaleString('pt-PT') + ' Kz';

    webpush.setVapidDetails('mailto:contacto@roquedigital.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    const payload = JSON.stringify({
      tipo: 'pedido',
      icon: '/assets/notif-encomenda.png',
      badge: '/assets/badge-encomenda.png',
      title: `💰 Nova venda! #RD${num}`,
      body: `${nome} comprou ${corta(itens, 90)} · ${total}`,
      tag: `venda-${num}`,
      url: `/mercado/pedidos.html?tab=vendas&o=${ord.id}`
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
    console.error('notificar-venda: erro interno.');
    return res.status(500).json({ error: 'Erro interno' });
  }
}
