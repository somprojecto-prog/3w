// manager/sw.js
// Service worker do painel de gestão — trata das notificações push
// (novas encomendas) e mantém o painel instalável (PWA) no ecrã principal.
// Necessário para o iPhone (iOS 16.4+) conseguir receber notificações push:
// o site tem de ser aberto a partir do ícone no ecrã principal.

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Chega um push do servidor (Serverless Functions /api/notificar-*)
self.addEventListener('push', (event) => {
  let dados = {};
  try { dados = event.data ? event.data.json() : {}; } catch (e) { dados = {}; }

  const tipo = dados.tipo || 'pedido';
  const titulo = dados.title || 'Nova encomenda';

  event.waitUntil((async () => {
    const lista = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const aVer = tipo === 'teste' ? false : lista.some((c) => c.visibilityState === 'visible');
    const tag = dados.tag || 'novo-pedido';

    const opcoes = {
      body: dados.body || 'Chegou uma nova encomenda no site.',
      icon: dados.icon || '/assets/logo-small.png',
      image: dados.image || '/assets/logo-small.png',
      badge: dados.badge || '/assets/badge-notificacao.png',
      lang: 'pt-PT',
      dir: 'auto',
      tag: tag,
      renotify: true,
      silent: false,                      // a notificação do sistema toca sempre
      timestamp: Date.now(),
      data: { url: new URL(dados.url || '/manager/dashboard.html', self.location.origin).href, tipo },
      requireInteraction: true
    };
    // Painel fechado: o telemóvel toca com som e vibra
    opcoes.actions = [{ action: 'abrir', title: 'Abrir' }];
    opcoes.vibrate = tipo === 'pedido' ? [250, 120, 250, 120, 500] : [250, 120, 250, 120, 400];

    // Mostra sempre a notificação do sistema (o iPhone exige isto em cada push)
    await self.registration.showNotification(titulo, opcoes);

    // Avisa as abas abertas para tocarem o som (o service worker não toca áudio)
    lista.forEach((c) => {
      try { c.postMessage({ tipo: tipo === 'pedido' ? 'nova-encomenda' : 'notificacao', dados }); } catch (e) {}
    });

  })());
});

// Clique na notificação → abre/foca o painel
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const alvo = (event.notification.data && event.notification.data.url) || '/manager/dashboard.html';
  const url = new URL(alvo, self.location.origin).href;
  const android = /android/i.test((self.navigator && self.navigator.userAgent) || '');
  event.waitUntil((async () => {
    // Android: abrir direto o link faz o telemóvel abrir a app instalada
    if (android && self.clients.openWindow) {
      try { await self.clients.openWindow(url); return; } catch (e) {}
    }
    const listaClientes = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const cliente of listaClientes) {
      if (cliente.url.includes('/manager/') && 'focus' in cliente) {
        return cliente.focus();
      }
    }
    if (self.clients.openWindow) return self.clients.openWindow(url);
  })());
});
