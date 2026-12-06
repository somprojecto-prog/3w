// manager/sw.js — notificações push e instalação PWA do painel de gestão.
self.addEventListener('install', (event) => { event.waitUntil(self.skipWaiting()); });
self.addEventListener('activate', (event) => { event.waitUntil(self.clients.claim()); });
self.addEventListener('push', (event) => {
  let dados = {};
  try { dados = event.data ? event.data.json() : {}; } catch (e) { dados = {}; }
  const tipo = dados.tipo || 'pedido';
  const titulo = dados.title || 'Nova notificação 3W';
  event.waitUntil((async () => {
    const lista = await self.clients.matchAll({ type:'window', includeUncontrolled:true });
    const aVer = tipo === 'teste' ? false : lista.some((c) => c.visibilityState === 'visible');
    const tag = dados.tag || 'novo-pedido';
    const alvo = new URL(dados.url || '/manager/dashboard.html', self.location.origin);
    if (alvo.origin !== self.location.origin) alvo.href = new URL('/manager/dashboard.html', self.location.origin).href;
    const opcoes = {
      body:dados.body || 'Chegou uma nova notificação no 3W.',
      icon:dados.icon || '/assets/logo-small.png',
      badge:dados.badge || '/assets/badge-notificacao.png',
      tag, renotify:true,
      silent:aVer,
      timestamp:Date.now(),
      data:{ url:alvo.href, tipo },
      requireInteraction:true,
      actions:[{ action:'abrir', title:'Abrir' }],
      vibrate:tipo === 'pedido' || tipo === 'popular' ? [180,70,260] : [90,45,110]
    };
    await self.registration.showNotification(titulo, opcoes);
    lista.forEach((c) => { try { c.postMessage({ tipo:tipo === 'pedido' ? 'nova-encomenda' : 'notificacao', dados }); } catch (e) {} });
  })());
});
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil((async () => {
    const janelas = await self.clients.matchAll({ type:'window', includeUncontrolled:true });
    janelas.forEach((c) => { try { c.postMessage({ tipo:'push-renovar' }); } catch (e) {} });
  })());
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const alvo = new URL((event.notification.data && event.notification.data.url) || '/manager/dashboard.html', self.location.origin);
  if (alvo.origin !== self.location.origin) alvo.href = new URL('/manager/dashboard.html', self.location.origin).href;
  const android = /android/i.test((self.navigator && self.navigator.userAgent) || '');
  event.waitUntil((async () => {
    if (android && self.clients.openWindow) { try { await self.clients.openWindow(alvo.href); return; } catch (e) {} }
    const janelas = await self.clients.matchAll({ type:'window', includeUncontrolled:true });
    for (const c of janelas) {
      if (c.url.includes('/manager/') && 'focus' in c) { await c.focus(); if ('navigate' in c) { try { await c.navigate(alvo.href); } catch (e) {} } return; }
    }
    if (self.clients.openWindow) return self.clients.openWindow(alvo.href);
  })());
});
