// /api/limpar-status.js
//
// Corre todos os dias (Vercel Cron, grátis) e apaga os Status já expirados:
// primeiro os ficheiros no Storage (bucket "status"), depois as linhas na tabela.
// Assim o armazenamento não enche com fotos e vídeos de status com mais de 24 h.
//
// Variáveis de ambiente (Vercel → Settings → Environment Variables):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY  (as mesmas das outras funções)
//   CRON_SECRET  -> um texto secreto qualquer; a Vercel envia-o sozinha no cron
//                   e assim mais ninguém consegue chamar esta função.

import { timingSafeEqual } from 'node:crypto';

const igual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

export default async function handler(req, res) {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CRON_SECRET } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !CRON_SECRET) {
    return res.status(500).json({ error: 'Configuração do servidor incompleta' });
  }
  if (!igual(req.headers.authorization || '', `Bearer ${CRON_SECRET}`)) {
    return res.status(401).json({ error: 'Não autorizado' });
  }

  const H = {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json'
  };
  const agora = new Date().toISOString();
  let ficheiros = 0, linhas = 0;

  try {
    // Até 500 status expirados por execução (repete no dia seguinte se houver mais)
    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/statuses?select=id,media_url&expires_at=lt.${encodeURIComponent(agora)}&limit=500`,
      { headers: H }
    );
    if (!r.ok) throw new Error('listar: ' + r.status);
    const expirados = await r.json();
    if (!expirados.length) return res.status(200).json({ ok: true, ficheiros, linhas });

    // Ficheiros no Storage, agrupados por bucket
    const porBucket = {};
    for (const s of expirados) {
      const m = String(s.media_url || '').match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+?)(\?|$)/);
      if (m) (porBucket[m[1]] ||= []).push(decodeURIComponent(m[2]));
    }
    for (const [bucket, prefixes] of Object.entries(porBucket)) {
      const d = await fetch(`${SUPABASE_URL}/storage/v1/object/${bucket}`, {
        method: 'DELETE', headers: H, body: JSON.stringify({ prefixes })
      });
      if (d.ok) ficheiros += prefixes.length;
    }

    // Linhas da tabela
    const ids = expirados.map(s => s.id).join(',');
    const del = await fetch(`${SUPABASE_URL}/rest/v1/statuses?id=in.(${ids})`, { method: 'DELETE', headers: H });
    if (!del.ok) throw new Error('apagar: ' + del.status);
    linhas = expirados.length;

    return res.status(200).json({ ok: true, ficheiros, linhas });
  } catch (e) {
    console.error('limpar-status: falha interna.');
    return res.status(500).json({ error: 'Falhou a limpeza' });
  }
}
