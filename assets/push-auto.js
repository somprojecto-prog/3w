/* push-auto.js — pede as notificações automaticamente a quem tem sessão iniciada.
   O navegador só deixa mostrar o pedido depois de a pessoa tocar/clicar no site,
   por isso o pedido aparece no primeiro toque. */
(function(){
  var URL_SB = 'https://ijbkwdtooypmgngtuwpy.supabase.co';
  var KEY_SB = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlqYmt3ZHRvb3lwbWduZ3R1d3B5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg5ODM5NTgsImV4cCI6MjEwNDU1OTk1OH0.YQLmJrag4GT_EDes3t0SfzgGyAAsDl8z1FNnSWyys1Q';
  var VAPID  = 'BIqNTxJPdAGYQRc8VUIkkFuWo1Bo-W5CJl1DyoGaY7eTnIY6NNAVN4yIupDEHQtGjx19osBtrCwBth4OJeFcDGc';

  function b64(base64){
    var pad = '='.repeat((4 - base64.length % 4) % 4);
    var raw = atob((base64 + pad).replace(/-/g,'+').replace(/_/g,'/'));
    return Uint8Array.from(raw.split('').map(function(c){ return c.charCodeAt(0); }));
  }

  function suportado(){
    return ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window) &&
           window.supabase && window.supabase.createClient;
  }
  var _sb = null;
  function cliente(){ if(!_sb) _sb = window.supabase.createClient(URL_SB, KEY_SB); return _sb; }

  async function guardarSubscricao(){
    var sb = cliente();
    var reg = await navigator.serviceWorker.register('/mercado/sw-mercado.js');
    await navigator.serviceWorker.ready;
    var sub = await reg.pushManager.getSubscription();
    if(!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey: b64(VAPID) });
    var j = sub.toJSON();
    await sb.rpc('chat_save_push', { p_endpoint:j.endpoint, p_p256dh:j.keys.p256dh, p_auth:j.keys.auth });
  }

  // Usado ao criar conta: pede a permissão logo no toque em "Criar conta"
  window.RDPush = {
    pedirPermissao: function(){
      try{
        if(!('Notification' in window)) return Promise.resolve('unsupported');
        if(Notification.permission !== 'default') return Promise.resolve(Notification.permission);
        return Notification.requestPermission();
      }catch(e){ return Promise.resolve('default'); }
    },
    guardar: function(){ return suportado() ? guardarSubscricao() : Promise.resolve(); }
  };

  function arrancar(){
    try{
      if(!suportado()) return;
      var sb = cliente();

      sb.auth.getSession().then(function(r){
        var ses = r && r.data && r.data.session; if(!ses) return;
        if(Notification.permission === 'granted'){ guardarSubscricao().catch(function(){}); return; }
        if(Notification.permission !== 'default') return;

        var feito = false;
        var evs = ['click','touchend','keydown'];
        function pedir(){
          if(feito) return; feito = true;
          evs.forEach(function(e){ document.removeEventListener(e, pedir, true); });
          Notification.requestPermission().then(function(p){ if(p === 'granted') guardarSubscricao().catch(function(){}); });
        }
        evs.forEach(function(e){ document.addEventListener(e, pedir, true); });
      }).catch(function(){});
    }catch(e){}
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
})();
