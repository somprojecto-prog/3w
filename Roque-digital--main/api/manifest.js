// /api/manifest.js
// Manifesto do painel (PWA / ícone no ecrã principal) com o logótipo atual do site.
// Substitui o manager/manifest.json estático: o ícone passa a ser o logótipo
// escolhido no painel (Imagens → Logótipo).
export default async function handler(req, res) {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  let logo = null;
  try {
    if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
      const r = await fetch(
        `${SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/site_settings?select=logo_url&id=eq.1`,
        { headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` } }
      );
      if (r.ok) { const d = await r.json(); logo = d && d[0] && d[0].logo_url || null; }
    }
  } catch (e) { /* usa o logótipo por defeito */ }

  const icons = logo
    ? [
        { src: logo, sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: logo, sizes: '512x512', type: 'image/png', purpose: 'any' }
      ]
    : [
        { src: '/assets/logo-small.png', sizes: '500x500', type: 'image/png', purpose: 'any' },
        { src: '/assets/logo.png', sizes: '1254x1254', type: 'image/png', purpose: 'any' }
      ];

  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300');
  res.status(200).send(JSON.stringify({
    name: 'Roque Digital — Gestor',
    short_name: 'RD Gestor',
    description: 'Painel de gestão da loja Roque Digital',
    start_url: '/manager/dashboard.html',
    scope: '/manager/',
    display: 'standalone',
    background_color: '#000000',
    theme_color: '#000000',
    icons
  }));
}
