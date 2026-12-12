/* push-auto.js — subscrições Push e som 3W para utilizadores autenticados.
   A permissão só é pedida depois de a pessoa tocar no botão deste aviso. */
(function(){
  'use strict';
  var URL_SB = 'https://ijbkwdtooypmgngtuwpy.supabase.co';
  var KEY_SB = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJpamJrd2R0b295cG1nbmd0dXdweSIsInJvbGUiOiJhbm9uIiwiaWF0IjoxNzg4OTgzOTU4LCJleHAiOjIxMDQ1NTk5OTh9.YQLmJrag4GT_EDes3t0SfzgGyAAsDl8z1FNnSWyys1Q';
  var VAPID = 'BIqNTxJPdAGYQRc8VUIkkFuWo1Bo-W5CJl1DyoGaY7eTnIY6NNAVN4yIupDEHQtGjx19osBtrCwBth4OJeFcDGc';
  var K_ADIAR = '3w_push_adiar_ate';
  function b64(s){ var pad='='.repeat((4-s.length%4)%4), raw=atob((s+pad).replace(/-/g,'+').replace(/_/g,'/')); return Uint8Array.from(raw.split('').map(function(c){return c.charCodeAt(0);})); }
  function suportado(){ return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && window.supabase && window.supabase.createClient; }
  var _sb=null;
  function cliente(){ if(!_sb) _sb=window.supabase.createClient(URL_SB,KEY_SB); return _sb; }
  async function guardarSubscricao(){
    if(!suportado() || Notification.permission!=='granted') throw new Error('Permissão Push não concedida.');
    var reg=await navigator.serviceWorker.register('/mercado/sw-mercado.js',{scope:'/mercado/'});
    await navigator.serviceWorker.ready;
    var sub=await reg.pushManager.getSubscription();
    if(!sub) sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(VAPID)});
    var j=sub.toJSON();
    var r=await cliente().rpc('chat_save_push',{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth});
    if(r && r.error) throw r.error;
    return true;
  }
  function esconderAviso(){ var e=document.getElementById('rd-push-cta'); if(e) e.remove(); }
  function adiar(){ try{localStorage.setItem(K_ADIAR,String(Date.now()+7*864e5));}catch(e){} esconderAviso(); }
  function mostrarAviso(){
    if(Notification.permission!=='default' || document.getElementById('rd-push-cta')) return;
    try{if(Date.now()<Number(localStorage.getItem(K_ADIAR)||0)) return;}catch(e){}
    if(!document.body) return;
    var ios=/iphone|ipad|ipod/i.test(navigator.userAgent||'') || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
    var instalada=(window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone===true;
    var st=document.createElement('style');
    st.textContent='#rd-push-cta{position:fixed;z-index:2147482000;left:14px;right:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 180px);max-width:460px;margin:auto;padding:15px 16px;border-radius:16px;background:#111;color:#fff;border:1px solid rgba(212,175,55,.65);box-shadow:0 12px 36px #0009;font:14px/1.4 system-ui,-apple-system,Segoe UI,sans-serif}#rd-push-cta b{display:block;font-size:15px;margin-bottom:4px}#rd-push-cta .rdpush-row{display:flex;gap:8px;margin-top:12px}#rd-push-cta button{border:0;border-radius:999px;padding:10px 14px;font:600 13px system-ui;cursor:pointer}#rd-push-cta [data-on]{background:linear-gradient(135deg,#f1d77a,#d4af37);color:#111;flex:1}#rd-push-cta [data-later]{background:#242424;color:#ddd}#rd-push-cta [data-msg]{font-size:12px;color:#f1d77a;margin-top:8px}';
    (document.head||document.documentElement).appendChild(st);
    var box=document.createElement('aside'); box.id='rd-push-cta'; box.setAttribute('role','region'); box.setAttribute('aria-label','Notificações 3W');
    box.innerHTML='<b>Recebe alertas do 3W, mesmo fora do site</b><span>'+(ios&&!instalada?'No iPhone/iPad, instala primeiro o 3W no ecrã principal (iOS 16.4 ou superior).':'Mensagens, encomendas e novidades. A permissão só será pedida se tocares em “Ativar”.')+'</span><div class="rdpush-row"><button type="button" data-on>'+(ios&&!instalada?'Ver como instalar':'Ativar notificações')+'</button><button type="button" data-later>Agora não</button></div><div data-msg aria-live="polite"></div>';
    box.querySelector('[data-later]').addEventListener('click',adiar);
    box.querySelector('[data-on]').addEventListener('click',async function(){
      var btn=this, msg=box.querySelector('[data-msg]'); btn.disabled=true; btn.textContent='A activar…';
      try{
        if(ios&&!instalada){if(window.RDPWA&&RDPWA.mostrarGuiaIOS){RDPWA.mostrarGuiaIOS();}else{msg.textContent='No Safari, escolhe Partilhar e depois Adicionar ao ecrã principal.';}btn.disabled=false;btn.textContent='Ver como instalar';return;}
        var p=await Notification.requestPermission();
        if(p!=='granted'){msg.textContent=p==='denied'?'Permissão bloqueada. Altera-a nas definições do navegador/dispositivo.':'Não foi concedida permissão.'; btn.disabled=false; btn.textContent='Tentar novamente';return;}
        await guardarSubscricao(); msg.textContent='Notificações activadas neste dispositivo.'; setTimeout(esconderAviso,1800);
      }catch(e){msg.textContent='Não foi possível guardar a subscrição. Verifica a ligação e tenta novamente.';btn.disabled=false;btn.textContent='Tentar novamente';}
    });
    document.body.appendChild(box);
  }
  window.RDPush={
    pedirPermissao:function(){try{if(!('Notification'in window))return Promise.resolve('unsupported');return Notification.permission==='default'?Notification.requestPermission():Promise.resolve(Notification.permission);}catch(e){return Promise.resolve('default');}},
    guardar:function(){return suportado()?guardarSubscricao():Promise.resolve();},
    notificar:async function(tipo,dados){
      if(!['novo_seguidor','pedido_amizade'].includes(tipo)||!dados||!dados.target_id) return false;
      try{
        var r=await cliente().auth.getSession(), ses=r&&r.data&&r.data.session;
        if(!ses) return false;
        var resp=await fetch('/api/notificar-social',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+ses.access_token},body:JSON.stringify({tipo:tipo,target_id:dados.target_id})});
        return resp.ok;
      }catch(e){return false;}
    }
  };

  /* Som audível no site aberto. Em segundo plano, o som é o definido pelo
     sistema operativo/navegador e não pode ser substituído por áudio arbitrário. */
  var Som=(function(){
    var ctx=null;
    function ligado(){try{return localStorage.getItem('3w_som')!=='off';}catch(e){return true;}}
    function obter(){if(!ctx){var A=window.AudioContext||window.webkitAudioContext;if(!A)return null;ctx=new A();}return ctx;}
    function desbloquear(){try{var c=obter();if(c&&c.state==='suspended')c.resume();if(c&&c.state==='running')['pointerdown','touchstart','keydown','click'].forEach(function(e){document.removeEventListener(e,desbloquear,true);});}catch(e){}}
    ['pointerdown','touchstart','keydown','click'].forEach(function(e){document.addEventListener(e,desbloquear,true);});
    var NOTAS={mensagem:[659.25,880,1174.66],pedido:[784,988,1174.66,1568],estado:[659.25,784,988],conta:[698.46,880,1046.5],avaliacao:[698.46,880,1046.5],produto:[698.46,880,1046.5],novo_seguidor:[659.25,880,1174.66],pedido_amizade:[659.25,880,1174.66],chamada:[523.25,659.25,783.99,1046.5],padrao:[659.25,880,1174.66]};
    function nota(c,f,t,d,v){var o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+d+.05);}
    var TOQUES={'3w':null,sino:[1046.5,1318.5,1568,2093],gota:[880,1318.5],alerta:[784,784,1046.5,784,1046.5],suave:[523.25,659.25,783.99]};
    function escolhido(tipo,previa){if(previa)return TOQUES[previa]||NOTAS[tipo]||NOTAS.padrao;var k='3w';try{k=localStorage.getItem('3w_toque')||'3w';}catch(e){}return TOQUES[k]||NOTAS[tipo]||NOTAS.padrao;}
    function tocar(tipo,previa){try{if(!previa&&!ligado())return;var c=obter();if(!c)return;var arr=escolhido(tipo,previa);var v=tipo==='chamada'?.36:.26;var passo=tipo==='chamada'?.15:.12;var fazer=function(){var t=c.currentTime+.02;arr.forEach(function(f,i){nota(c,f,t+i*passo,tipo==='chamada'?.28:.25,v);});if(tipo==='chamada')arr.forEach(function(f,i){nota(c,f,t+1.05+i*passo,.28,v);});};if(c.state==='suspended')c.resume().then(fazer).catch(function(){});else fazer();if(navigator.vibrate)navigator.vibrate(tipo==='chamada'?[300,120,300,120,500]:[120,60,120]);}catch(e){}}
    return{tocar:tocar,toques:Object.keys(TOQUES),prever:function(k){tocar('padrao',k);}};
  })();
  window.RDSom=Som;
  function primeiraLinha(t){return String(t||'').split('\n')[0];}
  if('serviceWorker'in navigator) navigator.serviceWorker.addEventListener('message',function(ev){
    var m=ev&&ev.data;if(!m)return;
    if(m.tipo==='push-renovar'){try{if(suportado()&&Notification.permission==='granted')guardarSubscricao().catch(function(){});}catch(e){}return;}
    if(m.tipo!=='push-3w'||!m.visivel)return;
    var d=m.dados||{};Som.tocar(d.tipo);
    if(!m.conversaAberta&&typeof RD!=='undefined'&&RD.showToast)RD.showToast('🔔 '+(d.title||'Nova notificação')+(d.body?' — '+primeiraLinha(d.body):''),3500);
  });
  async function arrancar(){
    try{
      if(!suportado())return;
      var r=await cliente().auth.getSession(),ses=r&&r.data&&r.data.session;if(!ses)return;
      if(Notification.permission==='granted'){guardarSubscricao().catch(function(){});return;}
      if(Notification.permission==='default')setTimeout(mostrarAviso,4500);
    }catch(e){}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',arrancar);else arrancar();
})();
