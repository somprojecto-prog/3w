// mercado/sw-mercado.js — recebe as notificações de mensagens do mercado.
// No iPhone (iOS 16.4+) o site tem de estar adicionado ao ecrã principal.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = {}; }

  event.waitUntil((async () => {
    // Se a conversa com essa pessoa já está aberta e visível, não incomoda
    const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const aVer = janelas.some((c) => c.visibilityState === 'visible' && d.from && c.url.includes('com=' + d.from));
    if (aVer) return;

    const t = d.tipo || 'mensagem';
    await self.registration.showNotification(d.title || 'Nova mensagem', {
      body: d.body || '',
      icon: d.icon || (t === 'mensagem' ? '/assets/notif-mensagem.png' : '/assets/notif-encomenda.png'),
      badge: d.badge || (t === 'mensagem' ? '/assets/badge-mensagem.png' : '/assets/badge-encomenda.png'),
      tag: d.tag || 'mensagem',
      renotify: true,
      vibrate: [150, 80, 150],
      timestamp: Date.now(),
      data: { url: d.url || '/mercado/mensagens.html' }
    });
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
