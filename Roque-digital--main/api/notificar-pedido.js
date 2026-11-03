// /api/notificar-pedido.js
//
// Serverless Function (Vercel) que envia uma notificação push (com som de
// dinheiro, tocado do lado do navegador) para TODOS os telemóveis que
// ativaram as notificações no painel manager — sempre que um pedido é
// finalizado no site (chamada feita a partir de loja/carrinho.html).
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

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método não permitido' });
  }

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

    try {
      webpush.setVapidDetails('mailto:contacto@roquedigital.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
      console.log('notificar-pedido: setVapidDetails OK');
    } catch (eVapid) {
      console.error('notificar-pedido: ERRO em setVapidDetails:', eVapid);
      return res.status(500).json({ error: 'Falha ao configurar VAPID', detalhe: String(eVapid) });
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

    // Logótipo atual do site (o mesmo escolhido no painel) para o ícone da notificação
    let iconeLogo;
    try {
      const rLogo = await fetch(
        `${SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/site_settings?select=logo_url&id=eq.1`,
        { headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` } }
      );
      if (rLogo.ok) { const l = await rLogo.json(); iconeLogo = l && l[0] && l[0].logo_url || undefined; }
    } catch (eLogo) { console.warn('notificar-pedido: não foi possível ler o logótipo:', eLogo); }

    const payload = JSON.stringify({
      icon: iconeLogo,
      title: `Novo pedido #${orderNumber}`,
      body: `${nome} - ${telefone || 'sem tel.'}${morada ? ' - ' + morada : ''} - Total: ${total || '-'}`,
      tag: `pedido-${orderNumber}`,
      url: '/manager/dashboard.html'
    });

    const idsParaRemover = [];

    const resultados = await Promise.allSettled(
      subscricoes.map((s, i) =>
        webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload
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
