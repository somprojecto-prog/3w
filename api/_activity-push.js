// Reserva atómica partilhada entre os endpoints Push existentes e o envio
// automático de user_notifications. Se a tabela ainda não existir, os endpoints
// antigos continuam a funcionar sem alteração de comportamento.
export async function claimActivityPush(rest, eventKey) {
  const key = encodeURIComponent(String(eventKey || ''));
  if (!key) return { present: false, claimed: false };

  let linhas;
  try {
    const r = await rest(`user_notifications?event_key=eq.${key}&select=id,push_sent_at`);
    if (!r.ok) return { present: false, claimed: false };
    linhas = await r.json();
  } catch (e) {
    return { present: false, claimed: false };
  }

  if (!Array.isArray(linhas) || !linhas.length) return { present: false, claimed: false };
  if (linhas.some((linha) => linha.push_sent_at)) return { present: true, claimed: false };

  try {
    const r = await rest(`user_notifications?event_key=eq.${key}&push_sent_at=is.null`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify({ push_sent_at: new Date().toISOString() })
    });
    if (!r.ok) return { present: true, claimed: false };
    const reservadas = await r.json();
    return { present: true, claimed: Array.isArray(reservadas) && reservadas.length > 0 };
  } catch (e) {
    return { present: true, claimed: false };
  }
}
