/* ===========================================================
   3W — Logótipo único para todo o site
   O logótipo é escolhido no painel (Imagens → Logótipo) e guardado em
   site_settings.logo_url. Este ficheiro, incluído em TODAS as páginas
   (loja e painel), aplica essa imagem em:
     • todos os <img> do logótipo (cabeçalho, ecrã de carregamento, painel, login…)
     • o ícone do separador (favicon) e o ícone da app no iPhone/Android
     • a imagem de partilha (og:image)
   O último logótipo fica guardado no telemóvel (localStorage), por isso as
   páginas já abrem com o logótipo certo, sem piscar o antigo.
   As notificações usam o mesmo logótipo (ver api/notificar-pedido.js).
   =========================================================== */
(function(){
  var SB_URL = "https://ijbkwdtooypmgngtuwpy.supabase.co";
  var SB_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlqYmt3ZHRvb3lwbWduZ3R1d3B5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg5ODM5NTgsImV4cCI6MjEwNDU1OTk1OH0.YQLmJrag4GT_EDes3t0SfzgGyAAsDl8z1FNnSWyys1Q";
  var CK = "rd_logo_url";
  var BASE = ((document.currentScript && document.currentScript.src) || "").replace(/logo-sync\.js.*$/, "");
  var LOGO_PADRAO = /assets\/logo(-small)?\.png(\?.*)?$/;

  function lerCache(){ try{ return localStorage.getItem(CK) || ""; }catch(e){ return ""; } }
  function gravarCache(u){ try{ if(u) localStorage.setItem(CK,u); else localStorage.removeItem(CK); }catch(e){} }

  function aplicar(url){
    if(!url) return;
    document.querySelectorAll('img').forEach(function(img){
      var src = img.getAttribute('src') || '';
      var eLogo = img.classList.contains('js-site-logo') || img.dataset.rdLogo === '1' || LOGO_PADRAO.test(src);
      if(eLogo && img.getAttribute('src') !== url){ img.setAttribute('src', url); }
      if(eLogo) img.dataset.rdLogo = '1';
    });
    // Garante que todas as páginas têm o logótipo no separador do navegador
    if(document.head && !document.querySelector('link[rel="icon"]')){ var li = document.createElement('link'); li.rel = 'icon'; li.href = url; document.head.appendChild(li); }
    document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="shortcut icon"]').forEach(function(l){
      if(l.getAttribute('href') !== url){ l.removeAttribute('type'); l.setAttribute('href', url); }
    });
    document.querySelectorAll('meta[property="og:image"]').forEach(function(m){ m.setAttribute('content', url); });
  }

  // Aplica já o logótipo guardado e vai aplicando a imagens que apareçam depois
  var cache = lerCache();
  if(cache){
    aplicar(cache);
    var obs = new MutationObserver(function(){ aplicar(cache); });
    obs.observe(document.documentElement, { childList:true, subtree:true });
    document.addEventListener('DOMContentLoaded', function(){ aplicar(cache); setTimeout(function(){ obs.disconnect(); }, 1500); });
  }

  // Vai buscar o logótipo atual à base de dados (uma chamada leve por página)
  function atualizar(){
    if(!window.fetch) return;
    fetch(SB_URL + "/rest/v1/site_settings?select=logo_url&id=eq.1", {
      headers:{ apikey:SB_KEY, Authorization:"Bearer " + SB_KEY }
    }).then(function(r){ return r.ok ? r.json() : []; }).then(function(rows){
      var url = rows && rows[0] && rows[0].logo_url || "";
      if(url && url !== lerCache()){ gravarCache(url); }
      // Sem logótipo guardado na base de dados: esquece o antigo e volta ao logótipo do site
      if(!url && lerCache()){ gravarCache(""); var d = BASE + "logo.png"; if(document.readyState === 'loading'){ document.addEventListener('DOMContentLoaded', function(){ aplicar(d); }); } else { aplicar(d); } return; }
      if(url){ if(document.readyState === 'loading'){ document.addEventListener('DOMContentLoaded', function(){ aplicar(url); }); } else { aplicar(url); } }
    }).catch(function(){});
  }

  // Chamado pelo painel logo a seguir a trocar o logótipo
  function definir(url){ gravarCache(url); aplicar(url); }

  window.RDLogo = { aplicar:aplicar, definir:definir, atualizar:atualizar };
  atualizar();
})();
