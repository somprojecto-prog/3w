// loja/sw-loja.js — recebe as notificações de mensagens da loja.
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

    await self.registration.showNotification(d.title || 'Nova mensagem', {
      body: d.body || '',
      icon: d.icon || '/assets/logo-small.png',
      badge: '/assets/badge-notificacao.png',
      tag: d.tag || 'mensagem',
      renotify: true,
      data: { url: d.url || '/loja/mensagens.html' }
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/loja/mensagens.html';
  event.waitUntil((async () => {
    const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of janelas) {
      if (c.url.includes('/loja/') && 'focus' in c) {
        await c.focus();
        if ('navigate' in c) { try { await c.navigate(url); } catch (e) {} }
        return;
      }
    }
    if (self.clients.openWindow) return self.clients.openWindow(url);
  })());
});
