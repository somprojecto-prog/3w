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
      badge: dados.badge || '/assets/badge-notificacao.png',
      tag: tag,
      renotify: true,
      silent: aVer,                       // painel aberto: o som é tocado pela página
      timestamp: Date.now(),
      data: { url: dados.url || '/manager/dashboard.html', tipo },
      requireInteraction: tipo === 'pedido' || tipo === 'produto'
    };
    // Painel fechado: o telemóvel toca com som e vibra
    if (!aVer) opcoes.vibrate = tipo === 'pedido' ? [250, 100, 250, 100, 400] : [200, 100, 200];

    // Mostra sempre a notificação do sistema (o iPhone exige isto em cada push)
    await self.registration.showNotification(titulo, opcoes);

    // Avisa as abas abertas para tocarem o som (o service worker não toca áudio)
    lista.forEach((c) => {
      try { c.postMessage({ tipo: tipo === 'pedido' ? 'nova-encomenda' : 'notificacao', dados }); } catch (e) {}
    });

    // Com o painel à frente, fecha o aviso do sistema (a página já avisou)
    if (aVer) {
      await new Promise((r) => setTimeout(r, 4000));
      const abertas = await self.registration.getNotifications({ tag: tag });
      abertas.forEach((n) => n.close());
    }
  })());
});

// Clique na notificação → abre/foca o painel
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/manager/dashboard.html';
  event.waitUntil(
    (async () => {
      const listaClientes = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const cliente of listaClientes) {
        if (cliente.url.includes('/manager/') && 'focus' in cliente) {
          return cliente.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })()
  );
});
