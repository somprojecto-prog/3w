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

// Chega um push do servidor (enviado pela Serverless Function /api/notificar-pedido)
self.addEventListener('push', (event) => {
  let dados = {};
  try { dados = event.data ? event.data.json() : {}; } catch (e) { dados = {}; }

  const tipo = dados.tipo || 'pedido';
  const titulo = dados.title || 'Nova encomenda';
  const opcoes = {
    body: dados.body || 'Chegou uma nova encomenda no site.',
    icon: dados.icon || '/assets/notif-encomenda.png',
    badge: dados.badge || '/assets/badge-encomenda.png',
    tag: dados.tag || 'novo-pedido',
    renotify: true,
    vibrate: [200, 100, 200],
    timestamp: Date.now(),
    data: { url: dados.url || '/manager/dashboard.html', tipo },
    requireInteraction: tipo === 'pedido'
  };

  event.waitUntil(self.clients.claim());
});

// Chega um push do servidor (enviado pela Serverless Function /api/notificar-pedido)
self.addEventListener('push', (event) => {
  let dados = {};
  try { dados = event.data ? event.data.json() : {}; } catch (e) { dados = {}; }

  const titulo = dados.title || 'Nova encomenda';
  const opcoes = {
    body: dados.body || 'Chegou uma nova encomenda no site.',
    icon: dados.icon || '/assets/logo-small.png',
    badge: '/assets/badge-notificacao.png',
    tag: dados.tag || 'novo-pedido',
    data: { url: dados.url || '/manager/dashboard.html' },
    requireInteraction: true
  };

  event.waitUntil(
    (async () => {
      // Mostra sempre a notificação do sistema (funciona com o painel
      // aberto ou fechado, em Android e iPhone).
      await self.registration.showNotification(titulo, opcoes);

      // Além disso, avisa qualquer aba do painel que esteja aberta/visível
      // para tocar o som de dinheiro personalizado (só é possível tocar
      // áudio a partir da própria página, não daqui do service worker).
      const listaClientes = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      listaClientes.forEach((cliente) => {
        cliente.postMessage({ tipo: tipo === 'pedido' ? 'nova-encomenda' : 'notificacao', dados });
      });
    })()
  );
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
