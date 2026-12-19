/* ===========================================================
   3W — Menu principal (incluído em todas as páginas do mercado)
   • Computador (>= 1024px):
       - Página inicial: menu no cabeçalho (Início · Carrinho · Produtos ...)
       - Outras páginas: barra lateral à esquerda, como no Instagram
   • Telemóvel (< 1024px): barra de menu sempre em baixo, em todas as páginas
   • Páginas de produtos: botão "Publicar produto" por baixo do cabeçalho, à esquerda
   =========================================================== */
(function(){
  var ICONS = {
    home:'<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 9.5V20a1 1 0 0 0 1 1H9a1 1 0 0 0 1-1v-4.5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1V20a1 1 0 0 0 1 1h2.5a1 1 0 0 0 1-1V9.5"/>',
    cart:'<path d="M3 3h2l2.4 12.4A2 2 0 0 0 9.36 17H18a2 2 0 0 0 1.98-1.7L21 8H6"/><circle cx="9.5" cy="20.5" r="1.5"/><circle cx="17.5" cy="20.5" r="1.5"/>',
    grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    play:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M3 8.5h18M9 3l3 5.5M15 3l3 5.5"/><path d="m10.5 12.5 4 2.5-4 2.5z" fill="currentColor"/>',
    heart:'<path d="M12 21s-7.5-4.6-10-9.3C.4 8 2.3 4 6.3 4c2 0 3.6 1.2 5.7 3.6C14.1 5.2 15.7 4 17.7 4c4 0 5.9 4 4.3 7.7-2.5 4.7-10 9.3-10 9.3z"/>',
    search:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    msg:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    bag:'<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
    plus:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v8M8 12h8"/>',
    status:'<path d="M12 3a9 9 0 0 1 9 9"/><path d="M21 12a9 9 0 0 1-9 9" stroke-dasharray="2.6 3"/><path d="M12 21a9 9 0 0 1-9-9" stroke-dasharray="2.6 3"/><path d="M3 12a9 9 0 0 1 9-9" stroke-dasharray="2.6 3"/><circle cx="12" cy="12" r="3.4" fill="currentColor" stroke="none"/>',
    user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
    gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    cam:'<path d="m22 8-6 4 6 4V8z"/><rect x="2" y="6" width="14" height="12" rx="2"/>'
  };
  function svg(k, s){ s = s || 18; return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+ICONS[k]+'</svg>'; }

  var pagina = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  if(pagina.indexOf('.') === -1) pagina = pagina ? pagina + '.html' : 'index.html';
  var slug = new URLSearchParams(location.search).get('slug');
  var naInicial = pagina === 'index.html';
  // Páginas de ecrã inteiro onde a barra de baixo atrapalharia
  var SEM_BARRA = { 'criar-video.html':1 };

  function ativo(k){
    if(k==='home')   return naInicial;
    if(k==='cart')   return pagina==='carrinho.html';
    if(k==='vid')    return pagina==='videos.html';
    if(k==='busca')  return pagina==='pesquisar.html';
    if(k==='msg')    return pagina==='mensagens.html';
    if(k==='vendas') return pagina==='pedidos.html';
    if(k==='prod')   return pagina==='secao.html' && slug==='todos';
    if(k==='status') return pagina==='status.html';
    if(k==='pub')    return pagina==='vender.html';
    if(k==='perfil') return pagina==='perfil.html' && !new URLSearchParams(location.search).get('u');
    return false;
  }
  function badgeHTML(attr, cls){ return attr ? '<em class="'+cls+'" '+attr+' style="display:none">0</em>' : ''; }

  /* ---------- Estilos partilhados (barra lateral, barra de baixo, Publicar produto) ---------- */
  function estilos(){
    if(document.getElementById('rd-nav-css')) return;
    var css = ''
      /* Barra de baixo (telemóvel) criada automaticamente */
      + '.bottom-nav.bn-auto{position:fixed;bottom:0;left:0;right:0;z-index:40;background:#000;border-top:1px solid rgba(212,175,55,.28);border-radius:22px 22px 0 0;box-shadow:0 -6px 20px rgba(0,0,0,.35);display:flex;padding:6px 6px calc(6px + env(safe-area-inset-bottom));font-family:Inter,system-ui,sans-serif}'
      + '.bottom-nav.bn-auto a{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px 4px;border-radius:14px;color:#A9A394;font-size:10.5px;font-weight:600;position:relative;text-decoration:none;-webkit-tap-highlight-color:transparent}'
      + '.bottom-nav.bn-auto a svg{flex-shrink:0}'
      + '.bottom-nav.bn-auto a.active{color:#F1D77A}'
      + '.bottom-nav.bn-auto .nav-badge{position:absolute;top:0;right:22%;background:#D4AF37;color:#000;font-size:9px;font-weight:800;font-style:normal;min-width:15px;height:15px;padding:0 3px;border-radius:999px;display:flex;align-items:center;justify-content:center}'
      + '.rd-global-search-row{display:flex;align-items:center;width:min(100% - 24px,1180px);margin:10px auto 0;padding:0;box-sizing:border-box}'
      + '.rd-global-search{display:flex;align-items:center;justify-content:flex-start;gap:8px;width:100%;height:42px;padding:0 13px;border:1px solid #303030;border-radius:12px;background:#0b0b0b;color:#e8e5dc;text-decoration:none;font:500 12px/1 Inter,system-ui,sans-serif;white-space:nowrap;box-sizing:border-box}'
      + '.rd-global-search:hover{border-color:#D4AF37;color:#F1D77A}'
      + '.rd-global-search svg{width:17px;height:17px;color:#D7C88E;flex:0 0 auto}'
      + '.mobile-account-nav.rd-account-ready{background:transparent !important;padding:6px 4px !important;overflow:hidden}'
      + '.rd-account-avatar{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;color:#fff;box-shadow:0 0 0 1px rgba(255,255,255,.2);flex:0 0 22px}'
      + '.rd-account-avatar svg{width:15px;height:15px;stroke:currentColor}'
      + '@media (max-width:1023px){'
      +   'body.has-bnav{padding-bottom:calc(74px + env(safe-area-inset-bottom)) !important}'
      +   'body.has-bnav .fab, body.has-bnav .fabs{bottom:calc(90px + env(safe-area-inset-bottom)) !important}'
      +   'body.has-bnav .toast2{bottom:calc(150px + env(safe-area-inset-bottom)) !important}'
      /* Mensagens: dentro de uma conversa a barra sai para dar lugar à caixa de escrever */
      +   'body.has-bnav:has(#vChat.on){padding-bottom:0 !important}'
      +   'body:has(#vChat.on) .bottom-nav{display:none !important}'
      +   '.side-nav{display:none !important}'
      + '}'
      /* Computador */
      + '.side-nav{display:none}'
      + '@media (min-width:1024px){'
      +   '.bottom-nav{display:none !important}'
      +   'body.has-side-nav{--side-w:76px;padding-left:var(--side-w) !important;padding-bottom:0 !important}'
      +   'body.has-side-nav .desk-nav{display:none !important}'
      +   '.side-nav{display:flex;flex-direction:column;position:fixed;top:0;left:0;bottom:0;width:var(--side-w);z-index:45;background:#000;border-right:1px solid rgba(212,175,55,.28);padding:22px 12px 18px;box-sizing:border-box;font-family:Inter,system-ui,sans-serif}'
      +   '.side-nav .sn-logo{display:flex;align-items:center;gap:12px;height:44px;padding:0 6px;margin:0 0 22px;color:#F5F1E6;text-decoration:none}'
      +   '.side-nav .sn-logo img{width:40px;height:40px;border-radius:12px;object-fit:cover;box-shadow:0 0 0 1px rgba(212,175,55,.28);flex-shrink:0}'
      +   '.side-nav .sn-logo b{font-family:Fraunces,Georgia,serif;font-size:22px;font-weight:700;white-space:nowrap}'
      +   '.side-nav .sn-items{display:flex;flex-direction:column;gap:4px;flex:1;min-height:0}'
      +   '.side-nav a.sn, .side-nav button.sn{position:relative;display:flex;align-items:center;gap:16px;height:48px;padding:0 14px;border-radius:12px;color:#F5F1E6;text-decoration:none;font:inherit;font-size:15px;font-weight:500;background:none;border:0;cursor:pointer;width:100%;text-align:left;transition:background .15s,color .15s;box-sizing:border-box}'
      +   '.side-nav .sn svg{width:24px;height:24px;flex-shrink:0;transition:transform .15s}'
      +   '.side-nav .sn:hover{background:rgba(212,175,55,.10)}'
      +   '.side-nav .sn:hover svg{transform:scale(1.06)}'
      +   '.side-nav .sn.active{font-weight:800;color:#F1D77A}'
      +   '.side-nav .sn.active svg{stroke-width:2.4}'
      +   '.side-nav .sn.pub{color:#000;background:linear-gradient(135deg,#F1D77A,#D4AF37);font-weight:700;margin-top:6px}'
      +   '.side-nav .sn.pub:hover{filter:brightness(1.06)}'
      +   '.side-nav .sn span{white-space:nowrap}'
      +   '.side-nav .sn-badge{position:absolute;top:6px;left:30px;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:#D4AF37;color:#000;font-size:10.5px;font-weight:800;font-style:normal;display:flex;align-items:center;justify-content:center;border:2px solid #000;box-sizing:content-box;line-height:1}'
      +   '.side-nav .sn-more{position:relative}'
      +   '.side-nav .sn-pop{position:absolute;left:4px;bottom:56px;width:240px;background:#141414;border:1px solid rgba(212,175,55,.28);border-radius:16px;padding:8px;box-shadow:0 18px 40px rgba(0,0,0,.6);display:none;z-index:2}'
      +   '.side-nav .sn-pop.on{display:block}'
      +   '.side-nav .sn-pop a{display:flex;align-items:center;gap:12px;padding:11px 12px;border-radius:10px;color:#F5F1E6;font-size:14px;text-decoration:none}'
      +   '.side-nav .sn-pop a:hover{background:rgba(212,175,55,.10)}'
      +   '.side-nav .sn-pop a svg{width:20px;height:20px}'
      /* Ícones só, como o Instagram; com nome em ecrãs largos */
      +   '.side-nav:not(.wide) .sn span, .side-nav:not(.wide) .sn-logo b{display:none}'
      +   '.side-nav:not(.wide) .sn{justify-content:center;padding:0}'
      +   '.side-nav:not(.wide) .sn-logo{justify-content:center;padding:0}'
      +   '.side-nav:not(.wide) .sn-badge{left:auto;right:6px}'
      +   '.side-nav .sn[data-tip]:hover::after{content:attr(data-tip);position:absolute;left:calc(100% + 10px);top:50%;transform:translateY(-50%);background:#141414;border:1px solid rgba(212,175,55,.28);color:#F5F1E6;font-size:12.5px;font-weight:600;padding:6px 10px;border-radius:8px;white-space:nowrap;pointer-events:none}'
      +   '.side-nav.wide .sn[data-tip]:hover::after{display:none}'
      /* Ajustes de páginas com elementos fixos */
      +   'body.has-side-nav .vtop{left:var(--side-w) !important}'
      +   'body.has-side-nav .status-float{right:28px}'
      + '}'
      + '@media (min-width:1280px){'
      +   'body.has-side-nav{--side-w:236px}'
      +   '.side-nav .sn span, .side-nav .sn-logo b{display:inline !important}'
      +   '.side-nav .sn{justify-content:flex-start !important;padding:0 14px !important}'
      +   '.side-nav .sn-logo{justify-content:flex-start !important;padding:0 6px !important}'
      +   '.side-nav .sn-badge{left:30px !important;right:auto !important}'
      +   '.side-nav .sn[data-tip]:hover::after{display:none}'
      + '}'
      /* Botão Publicar produto */
      + '.pub-row{display:flex;align-items:center;flex-wrap:wrap;gap:10px 14px;margin:0 0 18px}'
      + '.pub-row .back-link{margin:0 !important}'
      + '.pub-prod{display:inline-flex;align-items:center;gap:8px;padding:10px 16px;border-radius:12px;font-family:Inter,system-ui,sans-serif;font-size:14px;font-weight:800;color:#000 !important;text-decoration:none;background:linear-gradient(135deg,#F1D77A,#D4AF37 55%,#B8932A);box-shadow:0 6px 18px -8px rgba(212,175,55,.6);transition:filter .15s,transform .15s}'
      + '.pub-prod:hover{filter:brightness(1.06);transform:translateY(-1px)}'
      + '.pub-prod svg{width:18px;height:18px}';
    var st = document.createElement('style');
    st.id = 'rd-nav-css';
    st.textContent = css;
    document.head.appendChild(st);
  }

  /* ---------- Página inicial no computador: menu no cabeçalho ---------- */
  function construirTopo(){
    var header = document.querySelector('header.client-header, header.top-header');
    if(!header || document.querySelector('.desk-nav')) return;
    var alvo = header.querySelector('.header-row, .header-top') || header;
    var itens = [
      {k:'home', t:'Início',    h:'index.html',                ic:'home'},
      {k:'msg',  t:'Mensagens', h:'mensagens.html',            ic:'msg',   badge:'data-msg-badge'},
      {k:'prod', t:'Produtos',  h:'secao.html?slug=todos',     ic:'grid'},
      {k:'vid',  t:'Vídeos',    h:'videos.html',               ic:'play'},
      {k:'cart', t:'Carrinho',  h:'carrinho.html',             ic:'cart',  badge:'data-cart-badge'},
      {k:'vendas',t:'Vendas',   h:'pedidos.html',              ic:'bag',   badge:'data-vendas-badge'},
      {k:'busca',t:'Pesquisar', h:'pesquisar.html',            ic:'search'}
    ];
    var nav = document.createElement('nav');
    nav.className = 'desk-nav';
    nav.setAttribute('aria-label','Menu principal');
    nav.innerHTML = itens.map(function(i){
      return '<a href="'+i.h+'" data-k="'+i.k+'"'+(ativo(i.k)?' class="active" aria-current="page"':'')+'>'+svg(i.ic)+'<span>'+i.t+'</span>'+badgeHTML(i.badge,'desk-badge')+'</a>';
    }).join('');
    var user = alvo.querySelector('.header-user');
    if(user){ alvo.insertBefore(nav, user); } else { alvo.appendChild(nav); }
    document.body.classList.add('has-desk-nav');
  }

  /* ---------- Outras páginas no computador: barra lateral (estilo Instagram) ---------- */
  function construirLateral(){
    if(document.querySelector('.side-nav')) return;
    var itens = [
      {k:'home',  t:'Início',     h:'index.html',            ic:'home'},
      {k:'busca', t:'Pesquisar',  h:'pesquisar.html',        ic:'search'},
      {k:'prod',  t:'Produtos',   h:'secao.html?slug=todos', ic:'grid'},
      {k:'vid',   t:'Vídeos',     h:'videos.html',           ic:'play'},
      {k:'cart',  t:'Carrinho',   h:'carrinho.html',         ic:'cart', badge:'data-cart-badge'},
      {k:'vendas', t:'Vendas',     h:'pedidos.html',          ic:'bag',  badge:'data-vendas-badge'},
      {k:'msg',   t:'Mensagens',  h:'mensagens.html',        ic:'msg',  badge:'data-msg-badge'},
      {k:'status',t:'Status',     h:'status.html',           ic:'status'},
      {k:'perfil',t:'Perfil',     h:'perfil.html',           ic:'user'},
      {k:'pub',   t:'Publicar produto', h:'vender.html',     ic:'plus', cls:'pub'}
    ];
    var nav = document.createElement('nav');
    nav.className = 'side-nav';
    nav.setAttribute('aria-label','Menu principal');
    nav.innerHTML =
      '<a class="sn-logo" href="index.html" aria-label="3W — Início"><img src="../assets/logo.png" alt=""><b>3W</b></a>'
      + '<div class="sn-items">'
      + itens.map(function(i){
          var on = ativo(i.k);
          return '<a class="sn'+(i.cls?' '+i.cls:'')+(on?' active':'')+'" href="'+i.h+'" data-tip="'+i.t+'"'+(on?' aria-current="page"':'')+'>'+svg(i.ic,24)+'<span>'+i.t+'</span>'+badgeHTML(i.badge,'sn-badge')+'</a>';
        }).join('')
      + '</div>'
      + '<div class="sn-more">'
      +   '<div class="sn-pop" id="snPop">'
      +     '<a href="favoritos.html">'+svg('heart',20)+'Favoritos</a>'
      +     '<a href="criar-video.html">'+svg('cam',20)+'Criar vídeo</a>'
      +     '<a href="conta.html">'+svg('gear',20)+'Definições</a>'
      +     '<a href="sobre.html">'+svg('user',20)+'Sobre nós</a>'
      +     '<a href="contactos.html">'+svg('msg',20)+'Contactos</a>'
      +   '</div>'
      +   '<button class="sn" type="button" data-tip="Mais" aria-expanded="false" id="snMoreBtn">'+svg('menu',24)+'<span>Mais</span></button>'
      + '</div>';
    document.body.insertBefore(nav, document.body.firstChild);
    document.body.classList.add('has-side-nav');

    var btn = nav.querySelector('#snMoreBtn'), pop = nav.querySelector('#snPop');
    btn.addEventListener('click', function(e){
      e.stopPropagation();
      var on = pop.classList.toggle('on');
      btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    });
    document.addEventListener('click', function(e){
      if(!pop.contains(e.target)){ pop.classList.remove('on'); btn.setAttribute('aria-expanded','false'); }
    });
    // Mostrar nomes ao lado dos ícones só quando há espaço
    function largura(){ nav.classList.toggle('wide', window.innerWidth >= 1280); }
    largura(); window.addEventListener('resize', largura);
  }

  /* ---------- Telemóvel: barra de baixo sempre presente ---------- */
  function construirBaixo(){
    if(SEM_BARRA[pagina]) return;
    var existente = document.querySelector('.bottom-nav');
    if(existente){
      existente.querySelectorAll('a[href="pesquisar.html"], a.desktop-search-nav').forEach(function(a){ a.remove(); });
      if(!existente.querySelector('.mobile-account-nav')){
        var conta = document.createElement('a'); conta.href='perfil.html'; conta.className='mobile-account-nav'; conta.setAttribute('aria-label','Conta'); conta.innerHTML=svg('user',20)+'Conta'; existente.appendChild(conta);
      }
      prepararContaAbas();
      document.body.classList.add('has-bnav-own'); return;
    }
    var itens = [
      {k:'home', t:'Início',    h:'index.html',            ic:'home'},
      {k:'msg',  t:'Mensagens', h:'mensagens.html',        ic:'msg',  badge:'data-msg-badge'},
      {k:'prod', t:'Produtos',  h:'secao.html?slug=todos', ic:'grid'},
      {k:'vid',  t:'Vídeos',    h:'videos.html',           ic:'play'},
      {k:'perfil',t:'Conta',     h:'perfil.html',            ic:'user'}
    ];
    var nav = document.createElement('nav');
    nav.className = 'bottom-nav bn-auto';
    nav.setAttribute('aria-label','Menu');
    nav.innerHTML = itens.map(function(i){
      return '<a href="'+i.h+'"'+(ativo(i.k)?' class="active" aria-current="page"':'')+'>'+svg(i.ic,20)+i.t+(i.badge?'<em class="nav-badge" '+i.badge+' style="display:none">0</em>':'')+'</a>';
    }).join('');
    document.body.appendChild(nav);
    prepararContaAbas();
    document.body.classList.add('has-bnav');
  }

  function corConta(valor){
    var n=0, s=String(valor||'visitante'); for(var i=0;i<s.length;i++) n=((n<<5)-n)+s.charCodeAt(i)|0;
    var cores=['#7c5cff','#db5a8b','#1d9a8a','#d48b2d','#4c82d9','#a04fba','#4d9b55'];
    return cores[Math.abs(n)%cores.length];
  }
  function prepararContaAbas(uid, foto){
    document.querySelectorAll('.mobile-account-nav').forEach(function(el){
      var id=uid||'visitante', cor=corConta(id), imagem=foto||'';
      el.classList.add('rd-account-ready');
      el.classList.toggle('tem-foto',!!imagem);
      el.innerHTML=imagem ? '<img class="hu-foto" alt="O meu perfil"><span>Conta</span>' : '<span class="rd-account-avatar" style="background:'+cor+'">'+svg('user',15)+'</span><span>Conta</span>';
      if(imagem) el.firstChild.src=imagem;
    });
  }

  /* Pesquisa visível no topo de todas as páginas, excepto na inicial que já tem o seu botão. */
  function construirPesquisaTopo(){
    if(naInicial || pagina==='produto.html' || document.querySelector('.rd-global-search')) return;
    var header = document.querySelector('header.client-header, header.top-header, header.vtop, .bar');
    if(!header) return;
    var alvo = header.querySelector('.header-row, .header-top, .srow') || header;
    var row = document.createElement('div'); row.className='rd-global-search-row';
    var link = document.createElement('a');
    link.className='rd-global-search'; link.href='pesquisar.html'; link.setAttribute('aria-label','Pesquisar');
    link.innerHTML=svg('search',17)+'<span>Pesquisar</span>';
    row.appendChild(link);
    header.insertAdjacentElement('afterend', row);
  }

  /* ---------- Botão "Publicar produto" nas páginas de produtos ---------- */
  function botaoPublicar(){
    if(document.querySelector('.pub-prod')) return;
    var main = null;
    if(pagina === 'secao.html') main = document.querySelector('main.cat-main');
    else if(pagina === 'categoria.html') main = document.querySelector('main.store');
    else if(pagina === 'produto.html') main = document.querySelector('main.product-main');
    if(!main) return;
    var row = document.createElement('div');
    row.className = 'pub-row';
    row.innerHTML = '<a class="pub-prod" href="vender.html">'+svg('plus',18)+'Publicar produto</a>';
    var back = main.querySelector(':scope > .back-link');
    main.insertBefore(row, main.firstChild);
    if(back) row.appendChild(back);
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
      '<a class="mob-btn" href="carrinho.html" aria-label="Carrinho">'+ic('cart')+'<em class="mob-badge" data-cart-badge style="display:none">0</em></a>';
    var user = alvo.querySelector('.header-user');
    if(user){ alvo.insertBefore(box, user); } else { alvo.appendChild(box); }
    try{ if(window.RD && RD.updateBadges) RD.updateBadges(); }catch(e){}
  }

  /* ---- Ícone "Vendas e pedidos" (com bolinha de vendas novas) em todos os cabeçalhos ---- */
  function construirVendas(){
    if(pagina === 'pedidos.html' || pagina === 'perfil.html') return;
    if(!document.getElementById('rd-vendas-css')){
      var st = document.createElement('style'); st.id = 'rd-vendas-css';
      st.textContent = '.hv-btn{position:relative;display:inline-grid;place-items:center;width:40px;height:40px;border-radius:12px;border:1px solid rgba(212,175,55,.35);background:#141414;color:#F5F1E6;flex:0 0 auto;text-decoration:none;-webkit-tap-highlight-color:transparent}'
        + '.hv-btn svg{width:22px;height:22px}'
        + '.hv-badge{position:absolute;top:-5px;right:-5px;min-width:17px;height:17px;padding:0 4px;border-radius:999px;background:#E5484D;color:#fff;font:800 10px/17px Inter,sans-serif;text-align:center;font-style:normal;border:2px solid #000;box-sizing:content-box}'
        + 'header.top-header .hv-btn,.vh a.hv-btn{margin-left:auto}'
        + '.vh a.hv-btn{width:36px;height:36px}'
        + '[data-vendas-btn].hv-pos{position:relative}';
      document.head.appendChild(st);
    }
    function ic(t){ return '<svg viewBox="0 0 24 24" width="'+t+'" height="'+t+'" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+ICONS.bag+'</svg>'; }
    var bolha = '<em class="hv-badge" data-vendas-badge style="display:none">0</em>';
    function link(cls, tam){ return '<a class="'+cls+'" data-vendas-btn href="pedidos.html" aria-label="Vendas e pedidos">'+ic(tam)+bolha+'</a>'; }

    // Cabeçalho do telemóvel (páginas com header.client-header): junto às mensagens
    var box = document.querySelector('header.client-header .mob-actions');
    if(box && !box.querySelector('[data-vendas-btn]')){
      box.insertAdjacentHTML('afterbegin', '<a class="mob-btn" data-vendas-btn href="pedidos.html" aria-label="Vendas e pedidos">'+ic(24)+'<em class="mob-badge" data-vendas-badge style="display:none">0</em></a>');
    }
    // Páginas com header.top-header (carrinho, conta, favoritos…)
    document.querySelectorAll('header.top-header').forEach(function(h){
      if(!h.querySelector('[data-vendas-btn]')) h.insertAdjacentHTML('beforeend', link('hv-btn', 22));
    });
    // Pesquisar
    var srow = document.querySelector('header.sh .srow');
    if(srow && !srow.querySelector('[data-vendas-btn]')){
      var bm = srow.querySelector('#btnBm');
      var t = document.createElement('div'); t.innerHTML = link('ic hv-pos', 28);
      if(bm) srow.insertBefore(t.firstChild, bm); else srow.appendChild(t.firstChild);
    }
    // Vídeos
    var vt = document.querySelector('header.vtop');
    if(vt && !vt.querySelector('[data-vendas-btn]')){
      var sell = vt.querySelector('.sell');
      var wrap = document.createElement('div'); wrap.style.cssText = 'display:flex;align-items:center;gap:10px';
      wrap.innerHTML = link('hv-btn', 22);
      if(sell){ sell.parentNode.insertBefore(wrap, sell); wrap.appendChild(sell); } else vt.appendChild(wrap);
    }
    // Mensagens e Status
    var h1 = document.querySelector('.bar h1');
    if(h1 && !document.querySelector('.bar [data-vendas-btn]')){
      h1.insertAdjacentHTML('afterend', link('ico hv-pos', 22));
    }
    // Vender
    var vh = document.querySelector('.vh');
    if(vh && !vh.querySelector('[data-vendas-btn]')) vh.insertAdjacentHTML('beforeend', link('hv-btn', 22));
  }

  /* ---- Foto da pessoa no botão do perfil (em vez do boneco) ---- */
  function fotoNoCabecalho(sb, uid){
    try{
      if(!document.getElementById('rd-foto-css')){
        var st = document.createElement('style'); st.id = 'rd-foto-css';
        st.textContent = '.header-user.is-logged-in.tem-foto{border-radius:50% !important;overflow:hidden;padding:0 !important;min-width:0 !important;background:transparent !important;border:none !important;box-shadow:0 0 0 2px #D4AF37 !important}.header-user.tem-foto img.hu-foto{width:100%;height:100%;object-fit:cover;border-radius:50%;display:block}.mobile-account-nav.tem-foto{background:transparent !important;padding:6px 4px !important;overflow:hidden}.mobile-account-nav.tem-foto img.hu-foto{width:22px;height:22px;object-fit:cover;border-radius:50%;display:block;border:1px solid #D4AF37;box-sizing:border-box}';
        document.head.appendChild(st);
      }
      sb.rpc('public_profile', { p_user: uid }).then(function(r){
        var url = r && r.data && r.data.avatar_url;
        function aplicar(){
          prepararContaAbas(uid,url);
          if(!url) return;
          document.querySelectorAll('.header-user.is-logged-in').forEach(function(el){
            if(el.querySelector('img.hu-foto')) return;
            el.classList.add('tem-foto');
            el.innerHTML = '<img class="hu-foto" alt="O meu perfil">';
            el.firstChild.src = url;
          });
        }
        aplicar();
        // algumas páginas repõem o boneco depois de verificar a sessão: volta a pôr a foto
        var alvo = document.querySelector('header'); if(!alvo || !window.MutationObserver) return;
        new MutationObserver(aplicar).observe(alvo, { childList:true, subtree:true });
      }, function(){});
    }catch(e){}
  }

  /* ---- Emblema de mensagens por ler (precisa de sessão iniciada) ---- */
  function emblemaMensagens(){
    try{
      if(!window.supabase || !window.supabase.createClient) return;
      var sb = window.supabase.createClient('https://ijbkwdtooypmgngtuwpy.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlqYmt3ZHRvb3lwbWduZ3R1d3B5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg5ODM5NTgsImV4cCI6MjEwNDU1OTk1OH0.YQLmJrag4GT_EDes3t0SfzgGyAAsDl8z1FNnSWyys1Q');
      sb.auth.getSession().then(function(r){
        var ses = r && r.data && r.data.session; if(!ses) return;
        fotoNoCabecalho(sb, ses.user.id);
        // vendas novas (por confirmar) do utilizador como vendedor
        sb.from('orders').select('id',{count:'exact',head:true}).eq('seller_id',ses.user.id).eq('status','recebido').then(function(y){
          var m = (y && y.count) || 0;
          document.querySelectorAll('[data-vendas-badge]').forEach(function(el){ el.textContent = m>99?'99+':m; el.style.display = m>0 ? '' : 'none'; });
        }, function(){});
        return sb.from('chat_messages').select('id',{count:'exact',head:true}).eq('receiver_id',ses.user.id).is('read_at',null).then(function(x){
          var n = (x && x.count) || 0;
          document.querySelectorAll('[data-msg-badge]').forEach(function(el){ el.textContent = n>99?'99+':n; el.style.display = n>0 ? '' : 'none'; });
        });
      }).catch(function(){});
    }catch(e){}
  }

  function init(){
    estilos();
    if(naInicial) construirTopo(); else construirLateral();
    construirBaixo();
    construirPesquisaTopo();
    construirMobile();
    construirVendas();
    botaoPublicar();
    if(window.RD && RD.updateBadges) RD.updateBadges();
    emblemaMensagens();
    // Links antigos com #pesquisar levam à nova página de pesquisa
    if(location.hash === '#pesquisar'){ location.replace('pesquisar.html'); }
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
