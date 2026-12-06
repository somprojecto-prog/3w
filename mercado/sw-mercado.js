// mercado/sw-mercado.js — service worker do mercado 3W (PWA + notificações).
// Mantém a página offline, cache de rede e entrega push em segundo plano.
const VERSAO = 'v7-notificacao-chamada';
const CACHE_BASE = '3w-base-' + VERSAO;
const CACHE_RUN  = '3w-run-' + VERSAO;
const MAX_RUN = 120;
const ESPERA_REDE_MS = 5000;
const PRE_CACHE = ['/mercado/offline.html','/mercado/manifest.webmanifest','/assets/pwa/icon-192.png','/assets/pwa/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_BASE).then((c) => Promise.all(PRE_CACHE.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const nomes = await caches.keys();
    await Promise.all(nomes.filter((n) => n.indexOf('3w-') === 0 && n !== CACHE_BASE && n !== CACHE_RUN).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', (event) => { if (event.data && event.data.tipo === 'SKIP_WAITING') self.skipWaiting(); });
async function limitar(cache, max) {
  const chaves = await cache.keys();
  if (chaves.length > max) await Promise.all(chaves.slice(0, chaves.length - max).map((k) => cache.delete(k)));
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
    const timer = setTimeout(async () => { const r = await reserva(); if (r && !feito) { feito = true; resolve(r); } }, ESPERA_REDE_MS);
    fetch(request).then((resp) => { clearTimeout(timer); guardar(request, resp); if (!feito) { feito = true; resolve(resp); } })
      .catch(async () => { clearTimeout(timer); if (feito) return; feito = true; const r = await reserva(); resolve(r || (request.mode === 'navigate' ? await caches.match('/mercado/offline.html') : Response.error())); });
  });
}
function cacheComRevalidacao(request) {
  return caches.match(request).then((emCache) => { const rede = fetch(request).then((resp) => { guardar(request, resp); return resp; }).catch(() => emCache); return emCache || rede; });
}
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.indexOf('/api/') === 0 || req.destination === 'video' || req.destination === 'audio') return;
  if (req.mode === 'navigate' || req.destination === 'document' || req.destination === 'script' || req.destination === 'style' || url.pathname === '/mercado/manifest.webmanifest') { event.respondWith(redePrimeiro(req)); return; }
  if (req.destination === 'image' || req.destination === 'font') event.respondWith(cacheComRevalidacao(req));
});

self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = {}; }
  event.waitUntil((async () => {
    const tipo = d.tipo || 'mensagem';
    const janelas = await self.clients.matchAll({ type:'window', includeUncontrolled:true });
    const visiveis = janelas.filter((c) => c.visibilityState === 'visible');
    const noEcra = tipo === 'teste' ? false : visiveis.length > 0;
    const conversaAberta = visiveis.some((c) => d.from && c.url.includes('com=' + d.from));
    janelas.forEach((c) => { try { c.postMessage({ tipo:'push-3w', visivel:c.visibilityState === 'visible', conversaAberta, dados:{ tipo, title:d.title || '', body:d.body || '', url:d.url || '', from:d.from || '' } }); } catch (e) {} });

    const alvo = new URL(d.url || '/mercado/mensagens.html', self.location.origin);
    if (alvo.origin !== self.location.origin) alvo.href = new URL('/mercado/', self.location.origin).href;
    const social = ['mensagem','teste','seguidor','amizade','gosto','comentario','avaliacao','chamada'].includes(tipo);
    const opcoes = {
      body:d.body || '',
      icon:d.icon || (social ? '/assets/notif-mensagem.png' : '/assets/notif-encomenda.png'),
      badge:d.badge || (social ? '/assets/badge-mensagem.png' : '/assets/badge-encomenda.png'),
      tag:d.tag || tipo,
      renotify:true,
      // Em segundo plano o som é escolhido pelo sistema operativo; nunca silenciar uma chamada.
      silent:tipo === 'chamada' ? false : (conversaAberta || (noEcra && tipo !== 'teste')),
      timestamp:Date.now(),
      actions:tipo === 'chamada' ? [{ action:'abrir', title:'Atender' }] : [{ action:'abrir', title:'Abrir' }],
      data:{ url:alvo.href }
    };
    if (!conversaAberta || tipo === 'chamada') {
      opcoes.vibrate = tipo === 'chamada' ? [420,180,420,1100,420,180,420,1800] : (tipo === 'pedido' || tipo === 'popular' ? [180,70,260] : [90,45,110]);
      opcoes.requireInteraction = true;
    }
    // Web Push exige uma notificação visível; em segundo plano o som é controlado pelo sistema.
    await self.registration.showNotification(d.title || 'Nova notificação 3W', opcoes);
    if (conversaAberta) {
      await new Promise((r) => setTimeout(r, 1200));
      const abertas = await self.registration.getNotifications({ tag:opcoes.tag });
      abertas.forEach((n) => n.close());
    }
  })());
});
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil((async () => { const janelas = await self.clients.matchAll({ type:'window', includeUncontrolled:true }); janelas.forEach((c) => { try { c.postMessage({ tipo:'push-renovar' }); } catch (e) {} }); })());
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const alvo = new URL((event.notification.data && event.notification.data.url) || '/mercado/mensagens.html', self.location.origin);
  if (alvo.origin !== self.location.origin) alvo.href = new URL('/mercado/', self.location.origin).href;
  const android = /android/i.test((self.navigator && self.navigator.userAgent) || '');
  event.waitUntil((async () => {
    if (android && self.clients.openWindow) { try { await self.clients.openWindow(alvo.href); return; } catch (e) {} }
    const janelas = await self.clients.matchAll({ type:'window', includeUncontrolled:true });
    for (const c of janelas) {
      if (c.url.includes('/mercado/') && 'focus' in c) { await c.focus(); if ('navigate' in c) { try { await c.navigate(alvo.href); } catch (e) {} } return; }
    }
    if (self.clients.openWindow) return self.clients.openWindow(alvo.href);
  })());
});
