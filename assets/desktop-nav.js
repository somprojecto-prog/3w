/* ===========================================================
   3W STORE — Menu do computador
   Em ecrãs grandes (>= 1024px) mostra no cabeçalho o menu
   Início · Carrinho · Produtos · Vídeos · Pesquisar
   (no telemóvel continua a barra inferior). Incluído em todas as páginas da loja.
   =========================================================== */
(function(){
  var ICONS = {
    home:'<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 9.5V20a1 1 0 0 0 1 1H9a1 1 0 0 0 1-1v-4.5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1V20a1 1 0 0 0 1 1h2.5a1 1 0 0 0 1-1V9.5"/>',
    cart:'<path d="M3 3h2l2.4 12.4A2 2 0 0 0 9.36 17H18a2 2 0 0 0 1.98-1.7L21 8H6"/><circle cx="9.5" cy="20.5" r="1.5"/><circle cx="17.5" cy="20.5" r="1.5"/>',
    grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    play:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M3 8.5h18M9 3l3 5.5M15 3l3 5.5"/><path d="m10.5 12.5 4 2.5-4 2.5z" fill="currentColor"/>',
    heart:'<path d="M12 21s-7.5-4.6-10-9.3C.4 8 2.3 4 6.3 4c2 0 3.6 1.2 5.7 3.6C14.1 5.2 15.7 4 17.7 4c4 0 5.9 4 4.3 7.7-2.5 4.7-10 9.3-10 9.3z"/>',
    search:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    msg:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'
  };
  function svg(k){ return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+ICONS[k]+'</svg>'; }

  function construir(){
    var header = document.querySelector('header.client-header, header.top-header');
    if(!header || document.querySelector('.desk-nav')) return;
    var alvo = header.querySelector('.header-row, .header-top') || header;
    var pagina = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    var slug = new URLSearchParams(location.search).get('slug');
    function ativo(k){
      if(k==='home') return pagina==='index.html' || pagina==='';
      if(k==='cart') return pagina==='carrinho.html';
      if(k==='vid')  return pagina==='videos.html';
      if(k==='msg')  return pagina==='mensagens.html';
      if(k==='prod') return pagina==='secao.html' && slug==='todos';
      return false;
    }
    var itens = [
      {k:'home', t:'Início',    h:'index.html',                ic:'home'},
      {k:'cart', t:'Carrinho',  h:'carrinho.html',             ic:'cart',  badge:'data-cart-badge'},
      {k:'prod', t:'Produtos',  h:'secao.html?slug=todos',     ic:'grid'},
      {k:'vid',  t:'Vídeos',    h:'videos.html',               ic:'play'},
      {k:'msg',  t:'Mensagens', h:'mensagens.html',            ic:'msg',   badge:'data-msg-badge'},
      {k:'busca',t:'Pesquisar', h:'index.html#pesquisar',      ic:'search'}
    ];
    var nav = document.createElement('nav');
    nav.className = 'desk-nav';
    nav.setAttribute('aria-label','Menu principal');
    nav.innerHTML = itens.map(function(i){
      return '<a href="'+i.h+'" data-k="'+i.k+'"'+(ativo(i.k)?' class="active" aria-current="page"':'')+'>'+svg(i.ic)+'<span>'+i.t+'</span>'+(i.badge?'<em class="desk-badge" '+i.badge+' style="display:none">0</em>':'')+'</a>';
    }).join('');
    // Pesquisar: se a página já tem a janela de pesquisa, abre-a; senão vai à página inicial
    nav.querySelector('[data-k="busca"]').addEventListener('click', function(e){
      if(typeof window.abrirPesquisa === 'function'){ window.abrirPesquisa(e); }
    });
    var user = alvo.querySelector('.header-user');
    if(user){ alvo.insertBefore(nav, user); } else { alvo.appendChild(nav); }
    document.body.classList.add('has-desk-nav');
    if(window.RD && RD.updateBadges) RD.updateBadges();
  }

  /* ---- Cabeçalho do telemóvel: ícone de mensagens.
     O CSS só os mostra abaixo de 1024px; no computador ficam escondidos. ---- */
  function construirMobile(){
    var header = document.querySelector('header.client-header');
    if(!header || header.querySelector('.mob-actions')) return;
    var alvo = header.querySelector('.header-row, .header-top');
    if(!alvo) return;
    var box = document.createElement('div');
    box.className = 'mob-actions';
    function ic(k){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+ICONS[k]+'</svg>'; }
    box.innerHTML =
      '<a class="mob-btn" href="mensagens.html" aria-label="Mensagens">'+ic('msg')+'<em class="mob-badge" data-msg-badge style="display:none">0</em></a>';
    var user = alvo.querySelector('.header-user');
    if(user){ alvo.insertBefore(box, user); } else { alvo.appendChild(box); }
    if(window.RD && RD.updateBadges) RD.updateBadges();
  }

  /* ---- Emblema de mensagens por ler (precisa de sessão iniciada) ---- */
  function emblemaMensagens(){
    try{
      if(!window.supabase || !window.supabase.createClient) return;
      var sb = window.supabase.createClient('https://ijbkwdtooypmgngtuwpy.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlqYmt3ZHRvb3lwbWduZ3R1d3B5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg5ODM5NTgsImV4cCI6MjEwNDU1OTk1OH0.YQLmJrag4GT_EDes3t0SfzgGyAAsDl8z1FNnSWyys1Q');
      sb.auth.getSession().then(function(r){
        var ses = r && r.data && r.data.session; if(!ses) return;
        return sb.from('chat_messages').select('id',{count:'exact',head:true}).eq('receiver_id',ses.user.id).is('read_at',null).then(function(x){
          var n = (x && x.count) || 0;
          document.querySelectorAll('[data-msg-badge]').forEach(function(el){ el.textContent = n>99?'99+':n; el.style.display = n>0 ? '' : 'none'; });
        });
      }).catch(function(){});
    }catch(e){}
  }

  function init(){
    construir();
    construirMobile();
    emblemaMensagens();
    // Vindo de outra página com #pesquisar → abre a pesquisa
    window.addEventListener('load', function(){
      if(location.hash === '#pesquisar' && typeof window.abrirPesquisa === 'function'){
        try{ window.abrirPesquisa({ preventDefault:function(){} }); }catch(e){}
      }
    });
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
