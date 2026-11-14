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

  /* Partilha: SÓ o link público do mercado. Não pôr aqui links de gestão. */
  var LINK_OFICIAL = "https://3wstore.vercel.app/mercado/";
  var TITULO = "3W — Mercado e Entretenimento";
  var TEXTO_CONVITE =
    "🛍️🎬 Já conheces o 3W?\n" +
    "É o mercado onde compras e vendes com segurança — e ainda te divertes com vídeos, status e mensagens.\n\n" +
    "✨ Compra, vende e diverte-te.\n" +
    "📲 Entra e instala a app, é grátis:";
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
      ".rdpwa-btn[hidden]{display:none!important}" +
      ".rdpwa-big{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:14px 18px;font-size:1rem}" +
      ".rdpwa-big svg{width:20px;height:20px}" +
      ".rdpwa-guia .rdpwa-sec,.rdpwa-share .rdpwa-sec{background:#161616;color:#F1D77A;border:1px solid rgba(212,175,55,.45)}" +
      ".rdpwa-share{width:calc(100% - 32px);max-width:560px;margin:28px auto;background:linear-gradient(180deg,#0f0d06,#0a0a0a);border:1px solid rgba(212,175,55,.55);" +
        "border-radius:20px;padding:20px 18px 18px;text-align:center;color:#fff;box-shadow:0 14px 34px -14px rgba(0,0,0,.7);" +
        "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif}" +
      ".rdpwa-share .st{display:flex;align-items:center;gap:12px;text-align:left;margin-bottom:14px}" +
      ".rdpwa-share .st img{width:46px;height:46px;border-radius:12px;flex:none;background:#000}" +
      ".rdpwa-share .st b{display:block;font-size:1rem;line-height:1.25}" +
      ".rdpwa-share .st span{display:block;font-size:.82rem;color:#b9b9b9;margin-top:2px;line-height:1.35}" +
      ".rdpwa-share .lin{display:flex;gap:8px;margin-top:10px}" +
      ".rdpwa-share .lin .rdpwa-btn{flex:1;padding:12px 10px;font-size:.9rem;display:flex;align-items:center;justify-content:center;gap:6px}" +
      ".rdpwa-share .lin svg{width:18px;height:18px;flex:none}" +
      ".rdpwa-prev{background:#161616;border-radius:14px;padding:12px 14px;font-size:.86rem;line-height:1.45;color:#e6e1d3;margin:0 0 12px;text-align:left}" +
      ".rdpwa-prev .lk{display:block;margin-top:6px;color:#F1D77A;font-weight:600;word-break:break-all}" +
      ".rdpwa-redes{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:12px 0}" +
      ".rdpwa-redes a{display:flex;flex-direction:column;align-items:center;gap:6px;background:#161616;border:1px solid rgba(212,175,55,.3);border-radius:14px;" +
        "padding:12px 4px;color:#fff;text-decoration:none;font-size:.76rem;-webkit-tap-highlight-color:transparent}" +
      ".rdpwa-redes a svg{width:26px;height:26px;color:#F1D77A}" +
      ".rdpwa-guia .linha+.rdpwa-no{display:block;margin:10px auto 0}" +
      ".rdpwa-msg{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 96px);z-index:2147483003;max-width:min(92vw,380px);" +
        "background:#0c0c0c;color:#fff;border:1px solid rgba(212,175,55,.6);border-radius:999px;padding:10px 18px;font-size:.86rem;text-align:center;line-height:1.35;" +
        "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.6);animation:rdpwaSobe .25s ease both}" +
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
    appRelacionada = false; ls(K_INSTALADA, null);   // se o navegador oferece instalar, ainda não está instalada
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
  var SVG_BUSSOLA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5z"/></svg>';
  var SVG_ECRA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10.5 18.5h3"/></svg>';
  var SVG_SETA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v15"/><path d="M6 13l6 6 6-6"/></svg>';

  function mostrarGuiaIOS(){
    if(document.querySelector(".rdpwa-fundo")) return;
    css();
    var f = document.createElement("div");
    f.className = "rdpwa-fundo";
    var passos =
      '<li><span class="n">1</span><span>Abre o 3W no <b>Safari</b>' + (eSafari ? ' — já estás aqui ✓' : '. Toca em <b>Copiar link</b> e cola-o no Safari.') + '</span>' + SVG_BUSSOLA + '</li>' +
      '<li><span class="n">2</span><span>Toca no botão <b>Partilhar</b> ' + (eIpad ? 'no topo do Safari' : 'na barra em baixo') + '.</span>' + SVG_PARTILHAR + '</li>' +
      '<li><span class="n">3</span><span>Escolhe <b>Adicionar ao ecrã principal</b> e toca em <b>Adicionar</b>.</span>' + SVG_MAIS + '</li>';
    f.innerHTML =
      '<div class="rdpwa-guia" role="dialog" aria-modal="true" aria-label="Instalar o 3W no iPhone">' +
        '<div class="cab"><img alt="3W" src="' + icone() + '"><h2>Instala o 3W no teu iPhone</h2></div>' +
        '<ol>' + passos + '</ol>' +
        (eSafari ? '<div class="seta' + (eIpad ? ' topo' : '') + '">' + (eIpad ? 'O botão Partilhar está lá em cima' : 'O botão Partilhar está aqui em baixo') + SVG_SETA + '</div>' : '') +
        '<div class="linha">' +
          (eSafari ? '' : '<button type="button" class="rdpwa-btn rdpwa-ok" data-rd-acao="copiar">Copiar link</button>') +
          '<button type="button" class="rdpwa-btn ' + (eSafari ? 'rdpwa-ok' : 'rdpwa-sec') + '" data-fechar>Percebi</button>' +
        '</div>' +
      '</div>';
    function fechar(){ adiar(); remover(".rdpwa-fundo"); }
    f.addEventListener("click", function(e){ if(e.target === f) fechar(); });
    f.querySelector("[data-fechar]").addEventListener("click", fechar);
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

  /* ---------- Estado da app + botão "Instalar 3W / Abrir aplicação" ---------- */
  var appRelacionada = false;
  function verificarInstalada(){
    try{
      if(navigator.getInstalledRelatedApps){
        navigator.getInstalledRelatedApps().then(function(l){
          appRelacionada = !!(l && l.length);
          if(appRelacionada) ls(K_INSTALADA, "1");
          atualizarBotoes();
        }).catch(function(){});
      }
    }catch(e){}
  }
  function estadoApp(){
    if(standalone()) return "standalone";
    if(pedido) return "instalavel";
    if(appRelacionada || ls(K_INSTALADA) === "1") return "instalada";
    if(eIOS) return "ios";
    return "manual";
  }
  function podeInstalar(){ var e = estadoApp(); return e === "instalavel" || e === "ios"; }
  function atualizarBotoes(){
    var est = estadoApp();
    var l = document.querySelectorAll('[data-rd-acao="instalar"]'), i;
    for(i = 0; i < l.length; i++){
      l[i].hidden = (est === "standalone");
      l[i].setAttribute("data-estado", est);
      var r = l[i].querySelector(".rdpwa-rot");
      if(r) r.textContent = (est === "instalada") ? "Abrir aplicação" : "Instalar 3W";
    }
    var m = document.querySelectorAll("[data-pwa-install]");      // botões manuais antigos
    for(i = 0; i < m.length; i++) m[i].hidden = (est === "standalone");
  }

  function abrirApp(){
    mensagem("A abrir o 3W… Se não abrir, toca no ícone 3W no ecrã principal.", 5000);
    setTimeout(function(){ location.href = "/mercado/index.html?source=pwa"; }, 500);
  }
  function acaoInstalar(){
    fecharFundo();
    var e = estadoApp();
    if(e === "instalavel") return instalarAndroid().then(atualizarBotoes);
    if(e === "instalada") return abrirApp();
    if(e === "ios") return mostrarGuiaIOS();
    if(e === "manual") return ajudaManual();
  }

  /* ---------- Mensagens rápidas, copiar e partilhar ---------- */
  function mensagem(txt, ms){
    css(); remover(".rdpwa-msg");
    var m = document.createElement("div");
    m.className = "rdpwa-msg"; m.setAttribute("role", "status"); m.textContent = txt;
    document.body.appendChild(m);
    setTimeout(function(){ if(m.parentNode) m.parentNode.removeChild(m); }, ms || 2600);
  }
  function fecharFundo(){ remover(".rdpwa-fundo"); }

  function copiarLink(){
    var url = LINK_OFICIAL;
    function ok(){ mensagem("Link do 3W copiado ✓"); }
    function plano_b(){
      var t = document.createElement("textarea");
      t.value = url; t.setAttribute("readonly", "");
      t.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(t); t.select();
      try{ t.setSelectionRange(0, url.length); if(document.execCommand("copy")) ok(); else mensagem(url, 6000); }catch(e){ mensagem(url, 6000); }
      document.body.removeChild(t);
    }
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, plano_b); else plano_b();
  }

  function partilhar(){
    var dados = { title: TITULO, text: TEXTO_CONVITE, url: LINK_OFICIAL };
    if(navigator.share){
      try{ if(navigator.canShare && !navigator.canShare(dados)) return abrirMenu(); }catch(e){}
      return navigator.share(dados).catch(function(e){ if(e && e.name === "AbortError") return; abrirMenu(); });
    }
    abrirMenu();
  }

  var SVG_ENVIAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8 15.7 6.2M8.3 13.2l7.4 4.6"/></svg>';
  var SVG_LINK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/></svg>';
  var SVG_WA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.2a8.8 8.8 0 0 0-7.5 13.4L3.2 20.8l4.3-1.2A8.8 8.8 0 1 0 12 3.2z"/><path d="M9 8.6c-.2 3 2.4 5.8 5.6 6l1.1-1.4-2-1-.9.8a4 4 0 0 1-1.8-1.8l.8-.9-1-2z" fill="currentColor" stroke="none"/></svg>';
  var SVG_FB = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.6 21v-7.7h2.6l.4-3h-3V8.4c0-.9.3-1.5 1.5-1.5h1.6V4.2a20 20 0 0 0-2.3-.1c-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.6V21z"/></svg>';
  var SVG_TG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 4 3 11.2l5.6 2.1L19 6.3l-8.3 8.2V19l3.1-3.6 4.2 3.2z"/></svg>';
  var SVG_MAIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7.5 8 6 8-6"/></svg>';

  function enc(x){ return encodeURIComponent(x); }
  function linksRedes(){
    var completo = TEXTO_CONVITE + "\n" + LINK_OFICIAL;
    return [
      { n: "WhatsApp", i: SVG_WA, h: "https://wa.me/?text=" + enc(completo) },
      { n: "Facebook", i: SVG_FB, h: "https://www.facebook.com/sharer/sharer.php?u=" + enc(LINK_OFICIAL) },
      { n: "Telegram", i: SVG_TG, h: "https://t.me/share/url?url=" + enc(LINK_OFICIAL) + "&text=" + enc(TEXTO_CONVITE) },
      { n: "E-mail",   i: SVG_MAIL, h: "mailto:?subject=" + enc(TITULO) + "&body=" + enc(completo) }
    ];
  }

  var ROTULO_INSTALAR = '<span class="rdpwa-rot">Instalar 3W</span>';

  /* Menu completo de partilha (aparece em ecrãs sem menu nativo e a partir do perfil) */
  function abrirMenu(){
    fecharFundo(); css();
    var f = document.createElement("div");
    f.className = "rdpwa-fundo";
    var redes = linksRedes().map(function(r){
      return '<a href="' + r.h + '" target="_blank" rel="noopener noreferrer">' + r.i + '<span>' + r.n + '</span></a>';
    }).join("");
    f.innerHTML =
      '<div class="rdpwa-guia" role="dialog" aria-modal="true" aria-label="Partilhar o 3W">' +
        '<div class="cab"><img alt="3W" src="' + icone() + '"><h2>Partilhar o 3W</h2></div>' +
        '<div class="rdpwa-prev">' + TEXTO_CONVITE.replace(/\n/g, "<br>") + '<span class="lk">' + LINK_OFICIAL.replace(/^https?:\/\//, "") + '</span></div>' +
        (navigator.share ? '<button type="button" class="rdpwa-btn rdpwa-ok rdpwa-big" data-rd-acao="partilhar">' + SVG_ENVIAR + 'Partilhar 3W</button>' : '') +
        '<div class="rdpwa-redes">' + redes + '</div>' +
        '<div class="linha">' +
          '<button type="button" class="rdpwa-btn rdpwa-sec" data-rd-acao="copiar">Copiar link</button>' +
          '<button type="button" class="rdpwa-btn rdpwa-sec" data-rd-acao="instalar">' + ROTULO_INSTALAR + '</button>' +
        '</div>' +
        '<button type="button" class="rdpwa-btn rdpwa-no" data-rd-fechar>Fechar</button>' +
      '</div>';
    f.addEventListener("click", function(e){ if(e.target === f) fecharFundo(); });
    document.body.appendChild(f);
    atualizarBotoes();
  }

  /* Ajuda para navegadores sem botão de instalação automático */
  function ajudaManual(){
    css();
    var f = document.createElement("div");
    f.className = "rdpwa-fundo";
    f.innerHTML =
      '<div class="rdpwa-guia" role="dialog" aria-modal="true" aria-label="Instalar o 3W">' +
        '<div class="cab"><img alt="3W" src="' + icone() + '"><h2>Instalar o 3W</h2></div>' +
        '<ol>' +
          '<li><span class="n">1</span><span>No menu do navegador (<b>⋮</b>) escolhe <b>Instalar aplicação</b> ou <b>Adicionar ao ecrã principal</b>.</span></li>' +
          '<li><span class="n">2</span><span>Confirma em <b>Instalar</b>. O 3W fica no ecrã principal, sem barra do navegador.</span></li>' +
        '</ol>' +
        '<div class="rdpwa-prev" style="margin-bottom:14px">Não vês essa opção? Abre este link no <b>Chrome</b> (Android) ou no <b>Safari</b> (iPhone).</div>' +
        '<div class="linha"><button type="button" class="rdpwa-btn rdpwa-sec" data-rd-acao="copiar">Copiar link</button>' +
        '<button type="button" class="rdpwa-btn rdpwa-ok" data-rd-fechar>Percebi</button></div>' +
      '</div>';
    f.addEventListener("click", function(e){ if(e.target === f) fecharFundo(); });
    document.body.appendChild(f);
  }

  /* Cartão "Partilhar 3W" que se monta em qualquer <div data-rd-partilha> */
  function htmlCartao(){
    return '' +
      '<div class="st"><img alt="3W" src="' + icone() + '"><div><b>Convida amigos para o 3W</b><span>Partilha o link e instala a app no telemóvel — sem Play Store nem App Store.</span></div></div>' +
      '<button type="button" class="rdpwa-btn rdpwa-ok rdpwa-big" data-rd-acao="partilhar">' + SVG_ENVIAR + 'Partilhar 3W</button>' +
      '<div class="lin">' +
        '<button type="button" class="rdpwa-btn rdpwa-sec" data-rd-acao="copiar">' + SVG_LINK + 'Copiar link</button>' +
        '<button type="button" class="rdpwa-btn rdpwa-sec" data-rd-acao="instalar">' + SVG_ECRA + ROTULO_INSTALAR + '</button>' +
      '</div>';
  }
  function montarCartoes(){
    var l = document.querySelectorAll("[data-rd-partilha]");
    for(var i = 0; i < l.length; i++){
      if(l[i].getAttribute("data-rd-pronto")) continue;
      l[i].setAttribute("data-rd-pronto", "1");
      l[i].className = (l[i].className ? l[i].className + " " : "") + "rdpwa-share";
      css();
      l[i].innerHTML = htmlCartao();
    }
    atualizarBotoes();
  }

  /* Um único ouvinte trata todos os botões */
  document.addEventListener("click", function(e){
    var b = e.target.closest && e.target.closest("[data-rd-acao],[data-rd-fechar],[data-pwa-install]");
    if(!b) return;
    if(b.hasAttribute("data-rd-fechar")){ fecharFundo(); return; }
    e.preventDefault();
    var a = b.getAttribute("data-rd-acao") || "instalar";
    if(a === "partilhar") partilhar();
    else if(a === "copiar") copiarLink();
    else if(a === "menu") abrirMenu();
    else if(a === "instalar") acaoInstalar();
  });
  document.addEventListener("keydown", function(e){ if(e.key === "Escape") fecharFundo(); });
  try{
    var mq = window.matchMedia("(display-mode: standalone)");
    if(mq.addEventListener) mq.addEventListener("change", atualizarBotoes);
  }catch(e){}

  /* ---------- Arranque ---------- */
  var emCriarVideo = /\/criar-video\.html$/.test(path);   // ecrã da câmara: sem avisos por cima
  function agendar(fn){
    if(emCriarVideo) return;
    var quando = function(){ setTimeout(fn, ATRASO_MS); };
    if(document.readyState === "complete") quando(); else window.addEventListener("load", quando);
  }

  window.RDPWA = {
    partilhar: partilhar,
    abrirMenu: abrirMenu,
    copiarLink: copiarLink,
    instalar: acaoInstalar,
    estado: estadoApp,
    mostrarGuiaIOS: mostrarGuiaIOS,
    podeInstalar: podeInstalar,
    emStandalone: standalone,
    linkOficial: LINK_OFICIAL
  };

  registar();
  verificarInstalada();
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", montarCartoes); else montarCartoes();
  if(eIOS && !standalone()) agendar(cartaoIOS);
})();
