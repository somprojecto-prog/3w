// mercado/sw-mercado.js — service worker do mercado 3W (PWA + notificações).
// • Torna o site instalável (Android/iPhone) e mostra uma página offline.
// • Recebe as notificações de mensagens do mercado.
// No iPhone (iOS 16.4+) o site tem de estar adicionado ao ecrã principal.
//
// Atualizações: HTML, JS e CSS usam "rede primeiro" — sempre que há internet o
// utilizador recebe a versão publicada na Vercel; a cache só serve de reserva
// quando está offline. Por isso não é preciso mudar versões a cada deploy.
// (Só mude VERSAO se alterar a lógica de cache deste ficheiro.)

const VERSAO = 'v1';
const CACHE_BASE = '3w-base-' + VERSAO;
const CACHE_RUN  = '3w-run-' + VERSAO;
const MAX_RUN = 120;
const ESPERA_REDE_MS = 5000;

const PRE_CACHE = [
  '/mercado/offline.html',
  '/mercado/manifest.webmanifest',
  '/assets/pwa/icon-192.png',
  '/assets/pwa/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_BASE)
      .then((c) => Promise.all(PRE_CACHE.map((u) => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const nomes = await caches.keys();
    await Promise.all(nomes
      .filter((n) => n.indexOf('3w-') === 0 && n !== CACHE_BASE && n !== CACHE_RUN)
      .map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.tipo === 'SKIP_WAITING') self.skipWaiting();
});

async function limitar(cache, max) {
  const chaves = await cache.keys();
  if (chaves.length > max) {
    await Promise.all(chaves.slice(0, chaves.length - max).map((k) => cache.delete(k)));
  }
}

function guardar(request, response) {
  if (!response || response.status !== 200 || response.type !== 'basic') return;
  const copia = response.clone();
  caches.open(CACHE_RUN).then((c) => c.put(request, copia).then(() => limitar(c, MAX_RUN))).catch(() => {});
}

function redePrimeiro(request) {
  return new Promise((resolve) => {
    let feito = false;
    const reserva = async () => (await caches.match(request)) || (await caches.match(request, { ignoreSearch: true }));
    const timer = setTimeout(async () => {
      const r = await reserva();
      if (r && !feito) { feito = true; resolve(r); }
    }, ESPERA_REDE_MS);
    fetch(request).then((resp) => {
      clearTimeout(timer);
      guardar(request, resp);
      if (!feito) { feito = true; resolve(resp); }
    }).catch(async () => {
      clearTimeout(timer);
      if (feito) return;
      feito = true;
      const r = await reserva();
      resolve(r || (request.mode === 'navigate'
        ? await caches.match('/mercado/offline.html')
        : Response.error()));
    });
  });
}

function cacheComRevalidacao(request) {
  return caches.match(request).then((emCache) => {
    const rede = fetch(request).then((resp) => { guardar(request, resp); return resp; }).catch(() => emCache);
    return emCache || rede;
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.headers.has('range')) return;                 // vídeo/áudio em streaming
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;      // Supabase, CDNs, etc. ficam fora
  if (url.pathname.indexOf('/api/') === 0) return;
  if (req.destination === 'video' || req.destination === 'audio') return;

  if (req.mode === 'navigate' || req.destination === 'document' ||
      req.destination === 'script' || req.destination === 'style' ||
      url.pathname === '/mercado/manifest.webmanifest') {
    event.respondWith(redePrimeiro(req));
    return;
  }
  if (req.destination === 'image' || req.destination === 'font') {
    event.respondWith(cacheComRevalidacao(req));
  }
});

self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = {}; }

  event.waitUntil((async () => {
    const t = d.tipo || 'mensagem';
    const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const visiveis = janelas.filter((c) => c.visibilityState === 'visible');
    // O teste de notificações aparece sempre completo, mesmo com a página aberta
    const noEcra = t === 'teste' ? false : visiveis.length > 0;
    const conversaAberta = visiveis.some((c) => d.from && c.url.includes('com=' + d.from));

    // Site aberto à frente: a própria página toca o som 3W (e mostra um aviso curto).
    // Site fechado ou em segundo plano: a notificação do sistema toca com som.
    janelas.forEach((c) => {
      try {
        c.postMessage({
          tipo: 'push-3w',
          visivel: c.visibilityState === 'visible',
          conversaAberta: conversaAberta,
          dados: { tipo: t, title: d.title || '', body: d.body || '', url: d.url || '', from: d.from || '' }
        });
      } catch (e) {}
    });

    const tag = d.tag || 'mensagem';
    const opcoes = {
      body: d.body || '',
      icon: d.icon || (t === 'mensagem' || t === 'teste' ? '/assets/notif-mensagem.png' : '/assets/notif-encomenda.png'),
      badge: d.badge || (t === 'mensagem' || t === 'teste' ? '/assets/badge-mensagem.png' : '/assets/badge-encomenda.png'),
      tag: tag,
      renotify: true,
      silent: noEcra,                       // com o site aberto não há som duplicado
      timestamp: Date.now(),
      data: { url: d.url || '/mercado/mensagens.html' }
    };
    if (!noEcra) {
      // silent:false = o telemóvel toca o som de notificação; vibração só com o site fechado
      opcoes.vibrate = t === 'pedido' ? [250, 100, 250, 100, 400] : [150, 80, 150];
      if (t === 'pedido') opcoes.requireInteraction = true;   // vendas não passam despercebidas
    }

    // Mostra sempre a notificação (o iPhone exige isto em cada push).
    await self.registration.showNotification(d.title || 'Nova mensagem', opcoes);

    // Com o site aberto, fecha o aviso do sistema logo a seguir (a página já avisou).
    if (noEcra) {
      await new Promise((r) => setTimeout(r, conversaAberta ? 1200 : 4000));
      const abertas = await self.registration.getNotifications({ tag: tag });
      abertas.forEach((n) => n.close());
    }
  })());
});

// Se o navegador renovar a subscrição push, avisa as páginas abertas para a guardarem de novo
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil((async () => {
    const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    janelas.forEach((c) => { try { c.postMessage({ tipo: 'push-renovar' }); } catch (e) {} });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/mercado/mensagens.html';
  event.waitUntil((async () => {
    const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of janelas) {
      if (c.url.includes('/mercado/') && 'focus' in c) {
        await c.focus();
        if ('navigate' in c) { try { await c.navigate(url); } catch (e) {} }
        return;
      }
    }
    if (self.clients.openWindow) return self.clients.openWindow(url);
  })());
});
