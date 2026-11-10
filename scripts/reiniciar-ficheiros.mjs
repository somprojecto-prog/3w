// scripts/reiniciar-ficheiros.mjs
// Apaga TODOS os ficheiros (fotos, vídeos, avatares, chat, status) do Storage do Supabase.
// Mantém os buckets e, por omissão, os buckets "imagens" e "anuncios" (logótipo e banners).
//
// Uso (Node 18+):
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=xxxx node scripts/reiniciar-ficheiros.mjs
// Para apagar também os buckets mantidos:  ... node scripts/reiniciar-ficheiros.mjs --tudo
// NUNCA coloques a service role key dentro do site; usa-a só no teu computador.

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Define SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.'); process.exit(1);
}
const MANTER = process.argv.includes('--tudo') ? [] : ['imagens', 'anuncios'];
const H = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' };
const api = (p, o = {}) => fetch(`${SUPABASE_URL}/storage/v1${p}`, { headers: H, ...o });

async function listar(bucket, prefixo = '') {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const r = await api(`/object/list/${bucket}`, { method: 'POST', body: JSON.stringify({ prefix: prefixo, limit: 1000, offset }) });
    if (!r.ok) throw new Error(`listar ${bucket}: ${r.status}`);
    const itens = await r.json();
    for (const it of itens) {
      const caminho = prefixo ? `${prefixo}/${it.name}` : it.name;
      if (it.id === null) out.push(...await listar(bucket, caminho)); // pasta
      else out.push(caminho);
    }
    if (itens.length < 1000) break;
  }
  return out;
}

const rb = await api('/bucket');
if (!rb.ok) { console.error('Não foi possível listar buckets:', rb.status); process.exit(1); }
const buckets = (await rb.json()).map(b => b.name);

let total = 0;
for (const b of buckets) {
  if (MANTER.includes(b)) { console.log(`• ${b}: mantido`); continue; }
  const ficheiros = await listar(b);
  for (let i = 0; i < ficheiros.length; i += 100) {
    const lote = ficheiros.slice(i, i + 100);
    const r = await api(`/object/${b}`, { method: 'DELETE', body: JSON.stringify({ prefixes: lote }) });
    if (!r.ok) throw new Error(`apagar ${b}: ${r.status}`);
  }
  total += ficheiros.length;
  console.log(`• ${b}: ${ficheiros.length} ficheiros apagados`);
}
console.log(`Concluído: ${total} ficheiros apagados.`);
