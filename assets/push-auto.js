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


  /* ---------- Som 3W (site aberto) ----------
     Quando chega uma notificação e o site está aberto à frente, toca um som
     gerado por código (sem ficheiros de áudio) e mostra um aviso curto.
     Não há nenhum botão nem painel: continua tudo escondido.
     Para silenciar neste aparelho: localStorage.setItem('3w_som','off'). */
  var Som = (function(){
    var ctx = null;
    function ligado(){ try{ return localStorage.getItem('3w_som') !== 'off'; }catch(e){ return true; } }
    function obter(){
      if(!ctx){ var A = window.AudioContext || window.webkitAudioContext; if(!A) return null; ctx = new A(); }
      return ctx;
    }
    // Os navegadores só deixam tocar áudio depois do primeiro toque/clique na página
    function desbloquear(){
      try{
        var c = obter(); if(!c) return;
        if(c.state === 'suspended') c.resume();
        if(c.state === 'running') ['pointerdown','touchstart','keydown','click'].forEach(function(e){ document.removeEventListener(e, desbloquear, true); });
      }catch(e){}
    }
    ['pointerdown','touchstart','keydown','click'].forEach(function(e){ document.addEventListener(e, desbloquear, true); });

    var NOTAS = {
      mensagem: [880, 1318.5],                 // ding-dong
      pedido:   [1046.5, 1318.5, 1568, 2093],  // caixa registadora (venda/encomenda)
      estado:   [784, 988, 1175],              // estado da encomenda
      conta:    [988, 1318.5],
      avaliacao:[988, 1318.5],
      padrao:   [880, 1318.5]
    };
    function nota(c, freq, inicio, dur, vol){
      var osc = c.createOscillator(), g = c.createGain();
      osc.type = 'sine'; osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, inicio);
      g.gain.exponentialRampToValueAtTime(vol, inicio + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
      osc.connect(g); g.connect(c.destination);
      osc.start(inicio); osc.stop(inicio + dur + 0.05);
    }
    function tocar(tipo){
      try{
        if(!ligado()) return;
        var c = obter(); if(!c) return;
        var fazer = function(){
          var lista = NOTAS[tipo] || NOTAS.padrao, t0 = c.currentTime + 0.01;
          lista.forEach(function(f, i){ nota(c, f, t0 + i * 0.11, 0.38, 0.32); });
        };
        if(c.state === 'suspended') c.resume().then(fazer).catch(function(){}); else fazer();
        if(navigator.vibrate) navigator.vibrate([120, 60, 120]);
      }catch(e){}
    }
    return { tocar: tocar };
  })();
  window.RDSom = Som;

  function primeiraLinha(t){ return String(t || '').split('\n')[0]; }

  if('serviceWorker' in navigator){
    navigator.serviceWorker.addEventListener('message', function(ev){
      var m = ev && ev.data; if(!m) return;
      if(m.tipo === 'push-renovar'){ try{ if(suportado() && Notification.permission === 'granted') guardarSubscricao().catch(function(){}); }catch(e){} return; }
      if(m.tipo !== 'push-3w' || !m.visivel) return;
      var d = m.dados || {};
      Som.tocar(d.tipo);
      if(!m.conversaAberta && typeof RD !== 'undefined' && RD.showToast){
        RD.showToast('🔔 ' + (d.title || 'Nova notificação') + (d.body ? ' — ' + primeiraLinha(d.body) : ''), 3500);
      }
    });
  }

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
