/* ===========================================================
   3W — PWA (instalar a app no ecrã principal)
   • Regista o service worker do mercado (/mercado/sw-mercado.js).
   • Android/Chrome/Edge: mostra um cartão "Instalar a app 3W".
   • iPhone/iPad (Safari): mostra um guia visual passo a passo.
   • Avisa quando há uma nova versão do site (publicada na Vercel).
   • Só atua dentro de /mercado/ e não toca em login/dados.
   Botão manual (opcional): qualquer elemento com data-pwa-install
   abre a instalação (Android) ou o guia (iPhone).
   =========================================================== */
(function(){
  "use strict";
  var path = location.pathname || "";
  if (path.indexOf("/mercado/") !== 0) return;

  var SW_URL = "/mercado/sw-mercado.js";
  var SW_SCOPE = "/mercado/";
  var K_ADIAR = "rd_pwa_adiar_ate";
  var K_INSTALADA = "rd_pwa_instalada";
  var DIAS_ADIAR = 7;
  var ATRASO_MS = 6000;

  var ua = navigator.userAgent || "";
  var eIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var eSafari = /safari/i.test(ua) && !/crios|fxios|edgios|opios|gsa\/|fban|fbav|instagram|line\/|tiktok/i.test(ua);
  var eIpad = /ipad/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  function standalone(){
    return (window.matchMedia && matchMedia("(display-mode: standalone)").matches) ||
           window.navigator.standalone === true;
  }
  function ls(k, v){
    try{ if(v === undefined) return localStorage.getItem(k); if(v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }catch(e){}
    return null;
  }
  function adiado(){ var t = parseInt(ls(K_ADIAR) || "0", 10); return t && Date.now() < t; }
  function adiar(){ ls(K_ADIAR, String(Date.now() + DIAS_ADIAR * 864e5)); }

  if(standalone()){
    document.documentElement.classList.add("pwa-standalone");
    ls(K_INSTALADA, "1");
  }

  /* ---------- Service worker + atualizações ---------- */
  var recarregar = false;
  function registar(){
    if(!("serviceWorker" in navigator)) return;
    var tinhaControlador = !!navigator.serviceWorker.controller;

    navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE, updateViaCache: "none" }).then(function(reg){
      var ultima = 0;
      function verificar(){
        if(Date.now() - ultima < 10 * 60 * 1000) return;
        ultima = Date.now();
        reg.update().catch(function(){});
      }
      document.addEventListener("visibilitychange", function(){ if(document.visibilityState === "visible") verificar(); });
      window.addEventListener("online", verificar);
      setInterval(verificar, 30 * 60 * 1000);
    }).catch(function(){});

    navigator.serviceWorker.addEventListener("controllerchange", function(){
      if(recarregar) return;
      if(tinhaControlador) avisoAtualizacao();   // 1.ª instalação não precisa de aviso
      tinhaControlador = true;
    });
  }

  /* ---------- Estilos (só os do cartão/guia) ---------- */
  var cssFeito = false;
  function css(){
    if(cssFeito) return; cssFeito = true;
    var st = document.createElement("style");
    st.id = "rd-pwa-css";
    st.textContent =
      ".rdpwa-card{position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 84px);z-index:2147483000;max-width:440px;margin:0 auto;" +
        "background:#0c0c0c;color:#fff;border:1px solid rgba(212,175,55,.55);border-radius:18px;padding:14px;display:flex;gap:12px;align-items:center;" +
        "box-shadow:0 12px 40px rgba(0,0,0,.65);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;" +
        "animation:rdpwaSobe .35s ease both}" +
      ".rdpwa-card img{width:48px;height:48px;border-radius:12px;flex:none;background:#000}" +
      ".rdpwa-card .t{flex:1;min-width:0}" +
      ".rdpwa-card b{display:block;font-size:.95rem;line-height:1.2}" +
      ".rdpwa-card span{display:block;font-size:.8rem;color:#b9b9b9;margin-top:2px;line-height:1.3}" +
      ".rdpwa-card .bt{display:flex;flex-direction:column;gap:6px;flex:none}" +
      ".rdpwa-btn{border:0;border-radius:999px;padding:9px 16px;font-size:.85rem;font-weight:700;cursor:pointer;font-family:inherit;-webkit-tap-highlight-color:transparent}" +
      ".rdpwa-ok{background:linear-gradient(135deg,#F1D77A,#D4AF37);color:#000}" +
      ".rdpwa-no{background:transparent;color:#b9b9b9;padding:4px 8px;font-weight:500}" +
      ".rdpwa-fundo{position:fixed;inset:0;z-index:2147483001;background:rgba(0,0,0,.72);display:flex;align-items:flex-end;justify-content:center;animation:rdpwaFade .25s ease both}" +
      ".rdpwa-guia{width:100%;max-width:480px;background:#0c0c0c;color:#fff;border:1px solid rgba(212,175,55,.55);border-bottom:0;border-radius:22px 22px 0 0;" +
        "padding:20px 20px calc(env(safe-area-inset-bottom,0px) + 22px);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;animation:rdpwaSobe .35s ease both;max-height:92vh;overflow:auto}" +
      ".rdpwa-guia .cab{display:flex;align-items:center;gap:12px;margin-bottom:14px}" +
      ".rdpwa-guia .cab img{width:44px;height:44px;border-radius:11px;background:#000}" +
      ".rdpwa-guia h2{font-family:inherit;font-size:1.1rem;font-weight:700;margin:0;line-height:1.25;color:#fff}" +
      ".rdpwa-guia ol{list-style:none;margin:0 0 14px;padding:0;display:flex;flex-direction:column;gap:10px}" +
      ".rdpwa-guia li{display:flex;gap:12px;align-items:center;background:#161616;border-radius:14px;padding:12px;font-size:.92rem;line-height:1.35}" +
      ".rdpwa-guia li .n{flex:none;width:26px;height:26px;border-radius:50%;background:#D4AF37;color:#000;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:.85rem}" +
      ".rdpwa-guia li svg{flex:none;width:26px;height:26px;color:#F1D77A}" +
      ".rdpwa-guia .seta{text-align:center;color:#F1D77A;font-size:.8rem;margin:2px 0 12px}" +
      ".rdpwa-guia .seta svg{display:block;margin:4px auto 0;width:28px;height:28px;animation:rdpwaSalta 1.1s ease-in-out infinite}" +
      ".rdpwa-guia .seta.topo svg{transform:rotate(180deg);animation:none}" +
      ".rdpwa-guia .linha{display:flex;gap:8px}" +
      ".rdpwa-guia .linha .rdpwa-btn{flex:1;padding:12px 16px;font-size:.95rem}" +
      ".rdpwa-guia .rdpwa-sec{background:#1c1c1c;color:#fff}" +
      ".rdpwa-toast{position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 84px);z-index:2147483002;max-width:420px;margin:0 auto;background:#0c0c0c;color:#fff;" +
        "border:1px solid rgba(212,175,55,.55);border-radius:14px;padding:12px 14px;display:flex;gap:10px;align-items:center;justify-content:space-between;font-size:.88rem;" +
        "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.6);animation:rdpwaSobe .3s ease both}" +
      "@keyframes rdpwaSobe{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}" +
      "@keyframes rdpwaFade{from{opacity:0}to{opacity:1}}" +
      "@keyframes rdpwaSalta{0%,100%{transform:translateY(0)}50%{transform:translateY(6px)}}" +
      "@media (prefers-reduced-motion:reduce){.rdpwa-card,.rdpwa-guia,.rdpwa-fundo,.rdpwa-toast,.rdpwa-guia .seta svg{animation:none}}";
    document.head.appendChild(st);
  }

  function icone(){
    var l = ls("rd_logo_url");
    return l || "/assets/pwa/icon-192.png";
  }
  function remover(sel){ var e = document.querySelector(sel); if(e && e.parentNode) e.parentNode.removeChild(e); }

  /* ---------- Android / Chrome / Edge ---------- */
  var pedido = null;
  window.addEventListener("beforeinstallprompt", function(e){
    e.preventDefault();
    pedido = e;
    atualizarBotoes();
    agendar(mostrarCartaoAndroid);
  });
  window.addEventListener("appinstalled", function(){
    pedido = null; ls(K_INSTALADA, "1");
    remover(".rdpwa-card"); remover(".rdpwa-fundo");
    atualizarBotoes();
  });

  function instalarAndroid(){
    if(!pedido) return Promise.resolve(false);
    var p = pedido; pedido = null;
    remover(".rdpwa-card");
    p.prompt();
    return p.userChoice.then(function(r){
      if(r && r.outcome !== "accepted") adiar();
      return r && r.outcome === "accepted";
    }).catch(function(){ return false; });
  }

  function mostrarCartaoAndroid(){
    if(!pedido || standalone() || adiado() || document.querySelector(".rdpwa-card")) return;
    css();
    var c = document.createElement("div");
    c.className = "rdpwa-card"; c.setAttribute("role", "dialog"); c.setAttribute("aria-label", "Instalar a app 3W");
    c.innerHTML =
      '<img alt="3W" src="' + icone() + '">' +
      '<div class="t"><b>Instalar a app 3W</b><span>Abre mais depressa, em ecrã inteiro, direto do ecrã principal.</span></div>' +
      '<div class="bt"><button type="button" class="rdpwa-btn rdpwa-ok">Instalar</button><button type="button" class="rdpwa-btn rdpwa-no">Agora não</button></div>';
    c.querySelector(".rdpwa-ok").addEventListener("click", instalarAndroid);
    c.querySelector(".rdpwa-no").addEventListener("click", function(){ adiar(); remover(".rdpwa-card"); });
    document.body.appendChild(c);
  }

  /* ---------- iPhone / iPad ---------- */
  var SVG_PARTILHAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
  var SVG_MAIS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
  var SVG_ECRA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10.5 18.5h3"/></svg>';
  var SVG_SETA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v15"/><path d="M6 13l6 6 6-6"/></svg>';

  function mostrarGuiaIOS(){
    if(document.querySelector(".rdpwa-fundo")) return;
    css();
    var f = document.createElement("div");
    f.className = "rdpwa-fundo";
    var passos;
    if(eSafari){
      passos =
        '<li><span class="n">1</span><span>Toca no botão <b>Partilhar</b> ' + (eIpad ? 'no topo do Safari' : 'na barra em baixo') + '.</span>' + SVG_PARTILHAR + '</li>' +
        '<li><span class="n">2</span><span>Desliza e escolhe <b>Adicionar ao ecrã principal</b>.</span>' + SVG_MAIS + '</li>' +
        '<li><span class="n">3</span><span>Toca em <b>Adicionar</b>. O 3W fica no teu ecrã principal.</span>' + SVG_ECRA + '</li>';
    } else {
      passos =
        '<li><span class="n">1</span><span>Para instalar no iPhone, abre este site no <b>Safari</b>.</span>' + SVG_ECRA + '</li>' +
        '<li><span class="n">2</span><span>No Safari: <b>Partilhar</b> → <b>Adicionar ao ecrã principal</b> → <b>Adicionar</b>.</span>' + SVG_PARTILHAR + '</li>';
    }
    f.innerHTML =
      '<div class="rdpwa-guia" role="dialog" aria-modal="true" aria-label="Instalar o 3W no iPhone">' +
        '<div class="cab"><img alt="3W" src="' + icone() + '"><h2>Instala o 3W no teu iPhone</h2></div>' +
        '<ol>' + passos + '</ol>' +
        (eSafari ? '<div class="seta' + (eIpad ? ' topo' : '') + '">' + (eIpad ? 'O botão Partilhar está lá em cima' : 'O botão Partilhar está aqui em baixo') + SVG_SETA + '</div>' : '') +
        '<div class="linha">' +
          (eSafari ? '' : '<button type="button" class="rdpwa-btn rdpwa-ok" data-copiar>Copiar link</button>') +
          '<button type="button" class="rdpwa-btn ' + (eSafari ? 'rdpwa-ok' : 'rdpwa-sec') + '" data-fechar>Percebi</button>' +
        '</div>' +
      '</div>';
    function fechar(){ adiar(); remover(".rdpwa-fundo"); }
    f.addEventListener("click", function(e){ if(e.target === f) fechar(); });
    f.querySelector("[data-fechar]").addEventListener("click", fechar);
    var cp = f.querySelector("[data-copiar]");
    if(cp) cp.addEventListener("click", function(){
      var url = location.origin + "/mercado/index.html";
      (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(url) : Promise.reject()).then(function(){ cp.textContent = "Link copiado ✓"; }).catch(function(){ cp.textContent = url; });
    });
    document.body.appendChild(f);
  }

  function cartaoIOS(){
    if(standalone() || adiado() || document.querySelector(".rdpwa-card") || document.querySelector(".rdpwa-fundo")) return;
    css();
    var c = document.createElement("div");
    c.className = "rdpwa-card"; c.setAttribute("role", "dialog"); c.setAttribute("aria-label", "Instalar a app 3W");
    c.innerHTML =
      '<img alt="3W" src="' + icone() + '">' +
      '<div class="t"><b>Instala a app 3W</b><span>Adiciona ao ecrã principal do iPhone, sem App Store.</span></div>' +
      '<div class="bt"><button type="button" class="rdpwa-btn rdpwa-ok">Ver como</button><button type="button" class="rdpwa-btn rdpwa-no">Agora não</button></div>';
    c.querySelector(".rdpwa-ok").addEventListener("click", function(){ remover(".rdpwa-card"); mostrarGuiaIOS(); });
    c.querySelector(".rdpwa-no").addEventListener("click", function(){ adiar(); remover(".rdpwa-card"); });
    document.body.appendChild(c);
  }

  /* ---------- Aviso de nova versão ---------- */
  function avisoAtualizacao(){
    if(document.querySelector(".rdpwa-toast")) return;
    css();
    var t = document.createElement("div");
    t.className = "rdpwa-toast"; t.setAttribute("role", "status");
    t.innerHTML = '<span>Há uma nova versão do 3W.</span><button type="button" class="rdpwa-btn rdpwa-ok">Atualizar</button>';
    t.querySelector("button").addEventListener("click", function(){ recarregar = true; location.reload(); });
    document.body.appendChild(t);
  }

  /* ---------- Botões manuais (data-pwa-install) ---------- */
  function podeInstalar(){ return !standalone() && (!!pedido || eIOS); }
  function atualizarBotoes(){
    var lista = document.querySelectorAll("[data-pwa-install]");
    for(var i = 0; i < lista.length; i++) lista[i].hidden = !podeInstalar();
  }
  document.addEventListener("click", function(e){
    var b = e.target.closest && e.target.closest("[data-pwa-install]");
    if(!b) return;
    e.preventDefault();
    if(pedido) instalarAndroid(); else if(eIOS) mostrarGuiaIOS();
  });

  /* ---------- Arranque ---------- */
  var emCriarVideo = /\/criar-video\.html$/.test(path);   // ecrã da câmara: sem avisos por cima
  function agendar(fn){
    if(emCriarVideo) return;
    var quando = function(){ setTimeout(fn, ATRASO_MS); };
    if(document.readyState === "complete") quando(); else window.addEventListener("load", quando);
  }

  window.RDPWA = {
    instalar: function(){ if(pedido) return instalarAndroid(); if(eIOS) mostrarGuiaIOS(); return Promise.resolve(false); },
    mostrarGuiaIOS: mostrarGuiaIOS,
    podeInstalar: podeInstalar,
    emStandalone: standalone
  };

  registar();
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", atualizarBotoes); else atualizarBotoes();
  if(eIOS && !standalone()) agendar(cartaoIOS);
})();
