/* push-auto.js — subscrições Push e som 3W para utilizadores autenticados.
   A permissão só é pedida depois de a pessoa tocar no botão deste aviso. */
(function(){
  'use strict';
  var URL_SB = 'https://ijbkwdtooypmgngtuwpy.supabase.co';
  var KEY_SB = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlqYmt3ZHRvb3lwbWduZ3R1d3B5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg5ODM5NTgsImV4cCI6MjEwNDU1OTk1OH0.YQLmJrag4GT_EDes3t0SfzgGyAAsDl8z1FNnSWyys1Q';
  var VAPID = 'BIqNTxJPdAGYQRc8VUIkkFuWo1Bo-W5CJl1DyoGaY7eTnIY6NNAVN4yIupDEHQtGjx19osBtrCwBth4OJeFcDGc';
  var K_ADIAR = '3w_push_adiar_sessao_v1';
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
  function adiar(){ try{sessionStorage.setItem(K_ADIAR,'1');}catch(e){} esconderAviso(); }
  function mostrarAviso(){
    if(Notification.permission==='granted' || document.getElementById('rd-push-cta')) return;
    try{if(sessionStorage.getItem(K_ADIAR)==='1') return;}catch(e){}
    if(!document.body) return;
    var ios=/iphone|ipad|ipod/i.test(navigator.userAgent||'') || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
    var instalada=(window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone===true;
    var bloqueada=Notification.permission==='denied';
    var st=document.createElement('style');
    st.textContent='#rd-push-cta{position:fixed;z-index:2147482000;left:14px;right:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 180px);max-width:460px;margin:auto;padding:15px 16px;border-radius:16px;background:#111;color:#fff;border:1px solid rgba(212,175,55,.65);box-shadow:0 12px 36px #0009;font:14px/1.4 system-ui,-apple-system,Segoe UI,sans-serif}#rd-push-cta b{display:block;font-size:15px;margin-bottom:4px}#rd-push-cta .rdpush-row{display:flex;gap:8px;margin-top:12px}#rd-push-cta button{border:0;border-radius:999px;padding:10px 14px;font:600 13px system-ui;cursor:pointer}#rd-push-cta [data-on]{background:linear-gradient(135deg,#f1d77a,#d4af37);color:#111;flex:1}#rd-push-cta [data-later]{background:#242424;color:#ddd}#rd-push-cta [data-msg]{font-size:12px;color:#f1d77a;margin-top:8px}';
    (document.head||document.documentElement).appendChild(st);
    var box=document.createElement('aside'); box.id='rd-push-cta'; box.setAttribute('role','region'); box.setAttribute('aria-label','Notificações 3W');
    box.innerHTML='<b>'+(bloqueada?'Permissão de notificações bloqueada':'Recebe alertas do 3W, mesmo fora do site')+'</b><span>'+(bloqueada?'O navegador já bloqueou o pedido. Para o voltar a permitir, abre as definições do site no navegador e muda Notificações para Permitir.':ios&&!instalada?'No iPhone/iPad, instala primeiro o 3W no ecrã principal (iOS 16.4 ou superior).':'Mensagens, encomendas e novidades. A permissão só será pedida se tocares em “Ativar”.')+'</span><div class="rdpush-row"><button type="button" data-on>'+(bloqueada?'Como desbloquear':ios&&!instalada?'Ver como instalar':'Ativar notificações')+'</button><button type="button" data-later>Agora não</button></div><div data-msg aria-live="polite"></div>';
    box.querySelector('[data-later]').addEventListener('click',adiar);
    box.querySelector('[data-on]').addEventListener('click',async function(){
      var btn=this, msg=box.querySelector('[data-msg]'); btn.disabled=true; btn.textContent='A activar…';
      try{
        if(Notification.permission==='denied'){
          msg.textContent='No Chrome/Android: toca no ícone junto ao endereço → Permissões → Notificações → Permitir; depois actualiza o 3W. No iPhone, confirma também as definições de Notificações.';
          btn.disabled=false; btn.textContent='Já desbloqueei — tentar'; return;
        }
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
      if(!['novo_seguidor','pedido_amizade','gosto_video','comentario_video','gosto_status'].includes(tipo)||!dados) return false;
      try{
        var r=await cliente().auth.getSession(), ses=r&&r.data&&r.data.session;
        if(!ses) return false;
        var payload={tipo:tipo};
        if(tipo==='novo_seguidor'||tipo==='pedido_amizade'){if(!dados.target_id)return false;payload.target_id=dados.target_id;}
        else if(tipo==='gosto_video'){if(!dados.video_id)return false;payload.video_id=dados.video_id;}
        else if(tipo==='gosto_status'){if(!dados.status_id)return false;payload.status_id=dados.status_id;}
        else {if(!dados.comment_id)return false;payload.comment_id=dados.comment_id;}
        var resp=await fetch('/api/notificar-social',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json','Authorization':'Bearer '+ses.access_token},body:JSON.stringify(payload)});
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
    var TOQUES=['3w','sino','gota','alerta','suave'];
    var NOTAS={
      '3w':{n:[659.25,880,1174.66],p:.12,d:.25,v:.26},
      sino:{n:[784,988,1174.66,1568],p:.15,d:.34,v:.28},
      gota:{n:[1174.66,988,784],p:.17,d:.19,v:.24},
      alerta:{n:[880,659.25,880],p:.16,d:.22,v:.28},
      suave:{n:[523.25,659.25],p:.2,d:.32,v:.16}
    };
    function nota(c,f,t,d,v){var o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+d+.05);}
    function tocar(tom,previa){try{if(!previa&&!ligado())return;var chave=TOQUES.indexOf(tom)>=0?tom:(function(){try{return localStorage.getItem('3w_toque')||'3w';}catch(e){return'3w';}})();var cfg=NOTAS[chave]||NOTAS['3w'];var c=obter();if(!c)return;var fazer=function(){var t=c.currentTime+.02;cfg.n.forEach(function(f,i){nota(c,f,t+i*cfg.p,cfg.d,cfg.v);});};if(c.state==='suspended')c.resume().then(fazer).catch(function(){});else fazer();if(navigator.vibrate)navigator.vibrate([120,60,120]);}catch(e){}}
    return{toques:TOQUES.slice(),tocar:function(){tocar(null,false);},prever:function(k){tocar(k,true);}};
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
      if(Notification.permission==='default' || Notification.permission==='denied')setTimeout(mostrarAviso,4500);
    }catch(e){}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',arrancar);else arrancar();
})();
