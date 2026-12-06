/* push-auto.js — subscrição push do mercado e som de notificações 3W.
   A permissão só é pedida numa ação explícita do utilizador (ex.: Definições/conta).
   Push do sistema continua a funcionar em segundo plano; o som Web Audio é apenas
   para páginas abertas e depende das regras de áudio do navegador. */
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
    return ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window) && window.supabase && window.supabase.createClient;
  }
  var _sb = null;
  function cliente(){ if(!_sb) _sb = window.supabase.createClient(URL_SB, KEY_SB); return _sb; }

  async function guardarSubscricao(){
    if(!suportado() || Notification.permission !== 'granted') return;
    var sb = cliente();
    var reg = await navigator.serviceWorker.register('/mercado/sw-mercado.js', { scope:'/mercado/', updateViaCache:'none' });
    await navigator.serviceWorker.ready;
    var sub = await reg.pushManager.getSubscription();
    if(!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey:b64(VAPID) });
    var j = sub.toJSON();
    var r = await sb.rpc('chat_save_push', { p_endpoint:j.endpoint, p_p256dh:j.keys.p256dh, p_auth:j.keys.auth });
    if(r && r.error) throw r.error;
  }

  var Som = (function(){
    var ctx = null;
    function ligado(){ try{ return localStorage.getItem('3w_som') !== 'off'; }catch(e){ return true; } }
    function definir(valor){ try{ localStorage.setItem('3w_som', valor ? 'on' : 'off'); }catch(e){} return ligado(); }
    function obter(){ if(!ctx){ var A = window.AudioContext || window.webkitAudioContext; if(!A) return null; ctx = new A(); } return ctx; }
    function desbloquear(){
      try{
        var c = obter(); if(!c) return;
        if(c.state === 'suspended') c.resume();
        if(c.state === 'running') ['pointerdown','touchstart','keydown','click'].forEach(function(e){ document.removeEventListener(e, desbloquear, true); });
      }catch(e){}
    }
    ['pointerdown','touchstart','keydown','click'].forEach(function(e){ document.addEventListener(e, desbloquear, true); });
    var NOTAS = {
      mensagem:[1174.7,1568], seguidor:[880,1174.7], amizade:[698.5,880,1174.7],
      gosto:[659.3,880,1318.5], comentario:[784,988,1318.5],
      produto:[784,988,1318.5], popular:[659.3,880,1174.7,1568],
      pedido:[1046.5,1318.5,1568,2093], estado:[784,988,1174.7],
      conta:[880,1174.7], avaliacao:[988,1318.5], chamada:[880,1174.7,1568,1760], teste:[523.3,784,1046.5,1568], padrao:[880,1174.7]
    };
    function tocar(tipo){
      try{
        if(!ligado()) return;
        var c = obter(); if(!c) return;
        var lista = NOTAS[tipo] || NOTAS.padrao;
        var fazer = function(){
          var t0 = c.currentTime + 0.015;
          lista.forEach(function(freq, i){
            var inicio = t0 + i * 0.085, dur = 0.24;
            var osc = c.createOscillator(), harm = c.createOscillator(), gain = c.createGain();
            osc.type = 'triangle'; osc.frequency.setValueAtTime(freq, inicio);
            harm.type = 'sine'; harm.frequency.setValueAtTime(freq * 2, inicio);
            gain.gain.setValueAtTime(0.0001, inicio);
            gain.gain.exponentialRampToValueAtTime(0.16, inicio + 0.018);
            gain.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
            osc.connect(gain); harm.connect(gain); gain.connect(c.destination);
            osc.start(inicio); harm.start(inicio); osc.stop(inicio + dur + 0.03); harm.stop(inicio + dur + 0.03);
          });
        };
        if(c.state === 'suspended') c.resume().then(fazer).catch(function(){}); else fazer();
        if(navigator.vibrate) navigator.vibrate(tipo === 'pedido' || tipo === 'popular' ? [90,45,120] : [55,35,75]);
      }catch(e){}
    }
    return { tocar:tocar, ligado:ligado, definir:definir, testar:function(){ tocar('teste'); } };
  })();
  window.RDSom = Som;

  async function notificar(tipo, dados){
    try{
      var ses = await cliente().auth.getSession(), session = ses && ses.data && ses.data.session;
      if(!session) return;
      fetch('/api/notificar-evento', { method:'POST', keepalive:true,
        headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + session.access_token },
        body:JSON.stringify(Object.assign({ tipo:tipo }, dados || {})) }).catch(function(){});
    }catch(e){}
  }
  window.RDPush = {
    pedirPermissao:function(){
      try{
        if(!('Notification' in window)) return Promise.resolve('unsupported');
        if(Notification.permission !== 'default') return Promise.resolve(Notification.permission);
        return Notification.requestPermission();
      }catch(e){ return Promise.resolve('default'); }
    },
    guardar:function(){ return suportado() ? guardarSubscricao() : Promise.resolve(); },
    notificar:notificar
  };

  function primeiraLinha(t){ return String(t || '').split('\n')[0]; }
  if('serviceWorker' in navigator){
    navigator.serviceWorker.addEventListener('message', function(ev){
      var m = ev && ev.data; if(!m) return;
      if(m.tipo === 'push-renovar'){ try{ if(suportado() && Notification.permission === 'granted') guardarSubscricao().catch(function(){}); }catch(e){} return; }
      if(m.tipo !== 'push-3w' || !m.visivel) return;
      var d = m.dados || {};
      if(!m.conversaAberta) Som.tocar(d.tipo);
      if(!m.conversaAberta && typeof RD !== 'undefined' && RD.showToast){
        RD.showToast('🔔 ' + (d.title || 'Nova notificação') + (d.body ? ' — ' + primeiraLinha(d.body) : ''), 4000);
      }
    });
  }

  function arrancar(){
    try{
      if(!suportado()) return;
      var sb = cliente();
      sb.auth.getSession().then(function(r){
        var ses = r && r.data && r.data.session; if(!ses) return;
        // Permissão já concedida: garantir que este aparelho continua subscrito.
        // Não mostrar o diálogo sem uma escolha clara do utilizador.
        if(Notification.permission === 'granted') guardarSubscricao().catch(function(){});
      }).catch(function(){});
    }catch(e){}
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
})();
