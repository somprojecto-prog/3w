// /api/notificar-pedido.js
//
// Serverless Function (Vercel) que envia uma notificação push (com som de
// dinheiro, tocado do lado do navegador) para TODOS os telemóveis que
// ativaram as notificações no painel manager — sempre que um pedido é
// finalizado no site (chamada feita a partir de mercado/carrinho.html).
//
// Usa Web Push (protocolo standard, grátis, sem servidor externo) através
// da biblioteca "web-push". As subscrições de cada telemóvel ficam
// guardadas na tabela `push_subscriptions` do Supabase (ver SQL fornecido).
//
// Variáveis de ambiente necessárias (configurar em Vercel → Settings →
// Environment Variables):
//   VAPID_PUBLIC_KEY     -> mesma chave usada em manager/dashboard.html
//   VAPID_PRIVATE_KEY    -> chave privada (secreta, só aqui no servidor)
//   SUPABASE_URL          -> ex: https://xxxxxxxx.supabase.co
//   SUPABASE_SERVICE_ROLE_KEY -> chave "service_role" do Supabase (Settings → API)
//                                (precisa de ser a service_role, não a anon,
//                                 para conseguir ler todas as subscrições)

import webpush from 'web-push';
import { origemValida, limite } from './_seguranca.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método não permitido' });
  }

  if (!origemValida(req)) return res.status(403).json({ error: 'Origem não permitida' });

  const {
    VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY,
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY
  } = process.env;

  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('notificar-pedido: variáveis de ambiente em falta.');
    return res.status(500).json({ error: 'Configuração do servidor incompleta' });
  }

  // Diagnóstico: confirma, sem expor os valores, que nenhuma das 4
  // variáveis tem algo estranho (comprimento errado ou caracteres fora
  // de ASCII/Latin1, que partem os pedidos HTTP).
  function diagnosticar(nome, valor) {
    const foraDeAscii = [...valor].filter((c) => c.charCodeAt(0) > 255);
    console.log(
      `notificar-pedido: diagnóstico ${nome} -> tamanho=${valor.length}` +
      (foraDeAscii.length ? ` ⚠️ CARACTERES INVÁLIDOS: ${JSON.stringify(foraDeAscii)}` : ' (limpo)')
    );
  }
  diagnosticar('VAPID_PUBLIC_KEY', VAPID_PUBLIC_KEY);
  diagnosticar('VAPID_PRIVATE_KEY', VAPID_PRIVATE_KEY);
  diagnosticar('SUPABASE_URL', SUPABASE_URL);
  diagnosticar('SUPABASE_SERVICE_ROLE_KEY', SUPABASE_SERVICE_ROLE_KEY);

  try {
    const {
      orderNumber,
      nome,
      telefone,
      morada,
      itens,
      total,
      metodoPagamento
    } = req.body || {};

    if (!orderNumber || !nome) {
      return res.status(400).json({ error: 'Dados do pedido em falta' });
    }

    // SEGURANÇA: só aceita pedidos reais, feitos agora por quem está com sessão iniciada.
    // Sem isto, qualquer pessoa podia enviar notificações falsas a toda a equipa.
    const base = SUPABASE_URL.replace(/\/+$/, '');
    const admin = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` };
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ error: 'Sem sessão' });
    const rUser = await fetch(`${base}/auth/v1/user`, { headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` } });
    if (!rUser.ok) return res.status(401).json({ error: 'Sessão inválida' });
    const user = await rUser.json();
    if (!limite(`${'notificar-pedido'}:${user.id}`, 30, 60000)) return res.status(429).json({ error: 'Muitos pedidos. Espera um minuto.' });
    const num = String(orderNumber).replace(/\D/g, '');
    if (!num) return res.status(400).json({ error: 'Pedido inválido' });
    const rOrd = await fetch(`${base}/rest/v1/orders?order_number=eq.${num}&select=id,created_at,customers(auth_user_id)`, { headers: admin });
    const ord = rOrd.ok ? (await rOrd.json())[0] : null;
    if (!ord || !ord.customers || ord.customers.auth_user_id !== user.id) return res.status(403).json({ error: 'Não autorizado' });
    if (Date.now() - new Date(ord.created_at).getTime() > 10 * 60 * 1000) return res.status(403).json({ error: 'Pedido demasiado antigo' });

    try {
      webpush.setVapidDetails('mailto:contacto@roquedigital.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
      console.log('notificar-pedido: setVapidDetails OK');
    } catch (eVapid) {
      console.error('notificar-pedido: ERRO em setVapidDetails:', eVapid);
      return res.status(500).json({ error: 'Falha ao configurar VAPID' });
    }

    // Vai buscar todas as subscrições guardadas (um telemóvel = uma linha)
    const respostaSub = await fetch(
      `${SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/push_subscriptions?select=id,endpoint,p256dh,auth`,
      {
        headers: {
          apikey: SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
        }
      }
    );

    if (!respostaSub.ok) {
      console.error('notificar-pedido: erro ao buscar subscrições:', await respostaSub.text());
      return res.status(502).json({ error: 'Não foi possível ler as subscrições' });
    }

    const subscricoes = await respostaSub.json();
    console.log(`notificar-pedido: ${subscricoes.length} subscrição(ões) encontrada(s).`);

    subscricoes.forEach((s, i) => {
      diagnosticar(`subscricao[${i}].endpoint`, s.endpoint || '');
      diagnosticar(`subscricao[${i}].p256dh`, s.p256dh || '');
      diagnosticar(`subscricao[${i}].auth`, s.auth || '');
    });

    if (!subscricoes.length) {
      return res.status(200).json({ ok: true, enviados: 0, aviso: 'Nenhum telemóvel com notificações ativadas.' });
    }

    const corta = (t, n) => { t = String(t == null ? '' : t); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
    const linhas = [
      `${corta(nome, 60)}${total ? ' · ' + corta(total, 30) : ''}`,
      telefone ? `📞 ${corta(telefone, 30)}` : '',
      morada ? `📍 ${corta(morada, 90)}` : '',
      metodoPagamento ? `💳 ${corta(metodoPagamento, 40)}` : ''
    ].filter(Boolean);

    const payload = JSON.stringify({
      tipo: 'pedido',
      icon: '/assets/notif-encomenda.png',
      badge: '/assets/badge-encomenda.png',
      title: `Nova encomenda ${String(orderNumber).startsWith('#') ? orderNumber : '#' + orderNumber}`,
      body: linhas.join('\n'),
      tag: `pedido-${orderNumber}`,
      url: '/manager/dashboard.html'
    });

    const idsParaRemover = [];

    const resultados = await Promise.allSettled(
      subscricoes.map((s, i) =>
        webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          { urgency: 'high', TTL: 86400 }
        ).catch((err) => {
          console.error(`notificar-pedido: ERRO ao enviar para subscricao[${i}] (id=${s.id}):`, err && err.message ? err.message : err);
          // 404/410 = subscrição expirada ou revogada pelo navegador -> limpar da base de dados
          if (err && (err.statusCode === 404 || err.statusCode === 410)) {
            idsParaRemover.push(s.id);
          }
          throw err;
        })
      )
    );

    if (idsParaRemover.length) {
      await fetch(`${SUPABASE_URL}/rest/v1/push_subscriptions?id=in.(${idsParaRemover.join(',')})`, {
        method: 'DELETE',
        headers: {
          apikey: SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
        }
      }).catch((e) => console.warn('notificar-pedido: falha ao limpar subscrições expiradas:', e));
    }

    const enviados = resultados.filter((r) => r.status === 'fulfilled').length;
    const falhas = resultados.length - enviados;

    return res.status(200).json({ ok: true, enviados, falhas });
  } catch (err) {
    console.error('notificar-pedido: erro inesperado:', err);
    return res.status(500).json({ error: 'Erro interno' });
  }
}
