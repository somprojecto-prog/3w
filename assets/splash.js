/* ===========================================================
   3W — Ecrã de abertura (splash) estilo Instagram
   • Logótipo PARADO, centrado, sobre fundo preto.
   • Barra fina dourada de progresso na base (efeito de processamento).
   • Desaparece com fade suave quando a página termina de carregar
     (mínimo 900 ms para não "piscar", máximo 5 s por segurança).
   • Mostra-se uma vez por sessão/abertura da app, não em cada página.
   • Usa o logótipo guardado pelo logo-sync.js (rd_logo_url) ou o padrão.
   • Respeita "reduzir movimento" do sistema.
   Incluir como PRIMEIRO <script> do <head>.
   =========================================================== */
(function(){
  var SK = "rd_splash_visto";
  try{ if(sessionStorage.getItem(SK)) return; sessionStorage.setItem(SK, "1"); }catch(e){}

  var el = document.currentScript;
  var BASE = ((el && el.src) || "").replace(/splash\.js.*$/, "");
  var logo = "";
  try{ logo = localStorage.getItem("rd_logo_url") || ""; }catch(e){}
  if(!logo) logo = BASE + "logo-small.png";

  var css =
    "#rd-splash{position:fixed;inset:0;z-index:2147483647;background:#000;display:flex;align-items:center;justify-content:center;" +
      "opacity:1;transition:opacity .45s ease;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}" +
    "#rd-splash.sai{opacity:0;pointer-events:none}" +
    "#rd-splash img{width:112px;height:112px;object-fit:contain;display:block;pointer-events:none}" +
    "#rd-splash .rd-sp-barra{position:absolute;left:50%;bottom:max(56px,env(safe-area-inset-bottom,0px) + 40px);width:96px;height:2px;" +
      "margin-left:-48px;border-radius:2px;background:rgba(212,175,55,.18);overflow:hidden}" +
    "#rd-splash .rd-sp-barra i{position:absolute;top:0;left:0;height:100%;width:40%;border-radius:2px;" +
      "background:linear-gradient(90deg,transparent,#F1D77A,#D4AF37,transparent);animation:rdSpCorre 1.1s cubic-bezier(.4,0,.2,1) infinite}" +
    "@keyframes rdSpCorre{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}" +
    "@media (prefers-reduced-motion:reduce){#rd-splash{transition:none}#rd-splash .rd-sp-barra i{animation:none;width:100%;opacity:.6}}";

  var st = document.createElement("style");
  st.id = "rd-splash-css";
  st.textContent = css;

  var box = document.createElement("div");
  box.id = "rd-splash";
  box.setAttribute("role", "status");
  box.setAttribute("aria-label", "A carregar");
  box.innerHTML = '<img alt="3W" decoding="async" fetchpriority="high"><div class="rd-sp-barra"><i></i></div>';
  box.querySelector("img").src = logo;

  var root = document.documentElement;
  root.appendChild(st);
  root.appendChild(box);

  var inicio = Date.now(), feito = false;
  function fechar(){
    if(feito) return; feito = true;
    var resta = Math.max(0, 900 - (Date.now() - inicio));
    setTimeout(function(){
      box.classList.add("sai");
      setTimeout(function(){
        if(box.parentNode) box.parentNode.removeChild(box);
        if(st.parentNode) st.parentNode.removeChild(st);
      }, 500);
    }, resta);
  }

  if(document.readyState === "complete") fechar();
  else window.addEventListener("load", fechar);
  setTimeout(fechar, 5000); // segurança: nunca fica preso
})();
