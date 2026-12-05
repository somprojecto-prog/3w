// /api/_seguranca.js  (o "_" no início impede a Vercel de o expor como endereço público)
//
// Proteções partilhadas pelas funções /api/notificar-*:
//   • origemValida(req) -> recusa pedidos feitos a partir de OUTROS sites
//   • limite(chave, max, janelaMs) -> trava abusos (ex.: 30 pedidos por minuto por pessoa)
//
// Nota: o limite fica em memória de cada instância da Vercel, por isso é um travão
// "de melhor esforço" — chega para travar spam simples; não substitui a sessão iniciada.

const tentativas = new Map();

export function origemValida(req) {
  const origem = req.headers.origin;
  if (!origem) return false; // endpoints de browser: ausência de Origin falha de forma segura
  try {
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
    const parsed = new URL(origem);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && parsed.host.toLowerCase() === host;
  } catch (e) {
    return false;
  }
}

export function limite(chave, max = 30, janelaMs = 60000) {
  const agora = Date.now();
  const lista = (tentativas.get(chave) || []).filter((t) => agora - t < janelaMs);
  if (lista.length >= max) { tentativas.set(chave, lista); return false; }
  lista.push(agora);
  tentativas.set(chave, lista);
  if (tentativas.size > 5000) { // limpeza para não crescer sem fim
    for (const [k, v] of tentativas) if (!v.some((t) => agora - t < janelaMs)) tentativas.delete(k);
  }
  return true;
}
