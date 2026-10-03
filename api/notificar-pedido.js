// /api/notificar-pedido.js
//
// Serverless Function (Vercel) que envia um SMS automático para o gestor
// da loja sempre que um pedido é finalizado no site (chamada feita a
// partir de loja/carrinho.html, função notificarPedidoPorSMS()).
//
// Usa a API REST da Twilio diretamente (sem dependências extra).
//
// Variáveis de ambiente necessárias (configurar em Vercel → Settings →
// Environment Variables):
//   TWILIO_ACCOUNT_SID   -> começa com "AC..."
//   TWILIO_AUTH_TOKEN    -> token secreto da conta Twilio
//   TWILIO_FROM_NUMBER   -> número Twilio comprado (formato E.164, ex: +15017122661)
//   NOTIFICAR_SMS_PARA   -> número do gestor que recebe o SMS (ex: +244921587610)

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método não permitido' });
  }

  const {
    TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN,
    TWILIO_FROM_NUMBER,
    NOTIFICAR_SMS_PARA
  } = process.env;

  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_FROM_NUMBER || !NOTIFICAR_SMS_PARA) {
    console.error('notificar-pedido: variáveis de ambiente do Twilio em falta.');
    return res.status(500).json({ error: 'Configuração do servidor incompleta' });
  }

  try {
    const {
      orderNumber,
      nome,
      telefone,
      cidade,
      morada,
      itens,
      total,
      metodoPagamento
    } = req.body || {};

    if (!orderNumber || !nome) {
      return res.status(400).json({ error: 'Dados do pedido em falta' });
    }

    let texto = `Novo pedido #${orderNumber}\n`;
    texto += `Cliente: ${nome}\n`;
    texto += `Tel: ${telefone || '-'}\n`;
    texto += `Local: ${cidade || '-'}${morada ? ' - ' + morada : ''}\n`;
    if (itens) texto += `Produtos:\n${itens}\n`;
    texto += `Total: ${total || '-'}\n`;
    texto += `Pagamento: ${metodoPagamento || '-'}`;

    // Evita mensagens demasiado longas (custo extra em SMS concatenados)
    if (texto.length > 600) texto = texto.slice(0, 597) + '...';

    const corpo = new URLSearchParams({
      To: NOTIFICAR_SMS_PARA,
      From: TWILIO_FROM_NUMBER,
      Body: texto
    });

    const auth = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64');

    const respostaTwilio = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: corpo
      }
    );

    const dadosResposta = await respostaTwilio.json();

    if (!respostaTwilio.ok) {
      console.error('notificar-pedido: erro do Twilio ao enviar SMS:', dadosResposta);
      return res.status(502).json({ error: 'Falha ao enviar SMS', detalhe: dadosResposta.message });
    }

    return res.status(200).json({ ok: true, sid: dadosResposta.sid });
  } catch (err) {
    console.error('notificar-pedido: erro inesperado:', err);
    return res.status(500).json({ error: 'Erro interno' });
  }
}
