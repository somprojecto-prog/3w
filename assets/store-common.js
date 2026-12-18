/* ==========================================================
   3W — Módulo partilhado (carrinho, favoritos, pesquisa)
   Usado por: mercado/index.html, mercado/carrinho.html,
              mercado/favoritos.html, mercado/conta.html
   ========================================================== */

// Catálogo de demonstração — usado quando o Supabase não tiver produtos
const DEMO_PRODUCTS = [
  { id:'iphone15pro',    name:'iPhone 15 Pro',   brand:'Apple',    price:850000, tag:'NOVO',         emoji:'📱', category:'Telefones', rating:4.8 },
  { id:'perfume-elan',   name:'Perfume Élan',    brand:'Lattafa',  price:35000,  tag:'PROMOÇÃO',      emoji:'🌸', category:'Perfumes',  rating:4.6 },
  { id:'relogio-aurora', name:'Relógio Aurora',  brand:'Casio',    price:50000,  tag:null,           emoji:'⌚', category:'Relógios',  rating:4.9 },
  { id:'airpods-pro',    name:'AirPods Pro',     brand:'Apple',    price:75000,  tag:'MAIS VENDIDO', emoji:'🎧', category:'Áudio',     rating:4.7 },
  { id:'camisa-slim',    name:'Camisa Slim',     brand:'Zara',     price:18000,  tag:null,           emoji:'👕', category:'Moda',      rating:4.5 },
];

// Placeholder neutro para produtos sem imagem (usado em productCardHTML)
const IMG_PLACEHOLDER_SVG = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="opacity:.45;"><rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><path d="M21 15l-5-5L5 21"></path></svg>`;

const RD = {
  CART_KEY:'rd_cart',
  FAV_KEY:'rd_favs',

  // ---------- Carrinho ----------
  getCart(){ try{ return JSON.parse(localStorage.getItem(this.CART_KEY)) || []; }catch(e){ return []; } },
  saveCart(cart){ localStorage.setItem(this.CART_KEY, JSON.stringify(cart)); this.updateBadges(); },
  addToCart(product, qty=1){
    const cart = this.getCart();
    const existing = cart.find(i=>i.id===product.id);
    if(existing){ existing.qty += qty; } else { cart.push(Object.assign({}, product, { qty })); }
    this.saveCart(cart);
  },
  removeFromCart(id){ this.saveCart(this.getCart().filter(i=>i.id!==id)); },
  setQty(id, qty){
    const cart = this.getCart();
    const item = cart.find(i=>i.id===id);
    if(item){ item.qty = Math.max(1, qty); this.saveCart(cart); }
  },
  clearCart(){ this.saveCart([]); },
  cartCount(){ return this.getCart().reduce((n,i)=>n+i.qty,0); },
  cartTotal(){ return this.getCart().reduce((n,i)=>n+i.qty*i.price,0); },

  // ---------- Favoritos ----------
  getFavs(){ try{ return JSON.parse(localStorage.getItem(this.FAV_KEY)) || []; }catch(e){ return []; } },
  saveFavs(favs){ localStorage.setItem(this.FAV_KEY, JSON.stringify(favs)); this.updateBadges(); this.syncPublicFavs(); },
  // Se a pessoa escolheu "Favoritos públicos" nas Definições, guarda uma cópia
  // (só id, nome, preço e foto) para os outros a verem no perfil.
  _client(){
    try{ if(typeof sb !== 'undefined' && sb && sb.from && sb.auth) return sb; }catch(e){}
    try{ if(typeof supabase !== 'undefined' && supabase && supabase.from && supabase.auth) return supabase; }catch(e){}
    return null;
  },
  async syncPublicFavs(force){
    if(!force && localStorage.getItem('rd_favs_public') !== '1') return;
    const c = this._client(); if(!c) return;
    try{
      const { data:{ session } } = await c.auth.getSession(); if(!session) return;
      const lista = this.getFavs().slice(-60).map(p=>({ id:p.id, name:p.name, price:p.price, image:p.image || p.image_url || null }));
      await c.from('customers').update({ public_favorites: lista }).eq('auth_user_id', session.user.id);
    }catch(e){}
  },
  isFavorite(id){ return this.getFavs().some(i=>i.id===id); },
  toggleFavorite(product){
    let favs = this.getFavs();
    if(favs.some(i=>i.id===product.id)){ favs = favs.filter(i=>i.id!==product.id); }
    else{ favs.push(product); }
    this.saveFavs(favs);
    return this.isFavorite(product.id);
  },
  favCount(){ return this.getFavs().length; },

  // ---------- Emblemas (badges) ----------
  updateBadges(){
    const cartN = this.cartCount(), favN = this.favCount();
    document.querySelectorAll('[data-cart-badge]').forEach(el=>{
      el.textContent = cartN; el.style.display = cartN>0 ? '' : 'none';
    });
    document.querySelectorAll('[data-fav-badge]').forEach(el=>{
      el.textContent = favN; el.style.display = favN>0 ? '' : 'none';
    });
  },

  formatKz(n){ return Number(n).toLocaleString('pt-PT') + ' Kz'; },

  // ---------- Apagar um produto meu ----------
  // Devolve 'deleted' (apagado), 'paused' (já tinha encomendas: fica fora do mercado mas guardado no histórico) ou lança erro.
  async apagarProduto(sb, p, me){
    const r = await sb.from('products').delete().eq('id', p.id).eq('seller_id', me).select('id');
    if(!r.error && r.data && r.data.length){
      const urls = [].concat(Array.isArray(p.images) ? p.images : [], [p.image_url, p.image_url_hover, p.video_url]).filter(Boolean);
      urls.forEach(u=>{
        const m = String(u).match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+?)(\?|$)/);
        if(m){ const path = decodeURIComponent(m[2]); if(path.startsWith(me + '/')) sb.storage.from(m[1]).remove([path]).catch(()=>{}); }
      });
      this.removeFromCart && this.removeFromCart(p.id);
      return 'deleted';
    }
    // Produto com encomendas antigas não pode ser apagado da base de dados → retira-o do mercado
    if(r.error && (r.error.code === '23503' || /foreign key/i.test(r.error.message || ''))){
      const u = await sb.from('products').update({ active:false }).eq('id', p.id).eq('seller_id', me);
      if(!u.error) return 'paused';
    }
    throw (r.error || new Error('SEM_PERMISSAO: Sem permissão para apagar este produto. Se és o dono, corre o ficheiro supabase/apagar-mensagens-status.sql no Supabase.'));
  },

  // ---------- Vendedor (mercado) ----------
  escHTML(t){ return String(t==null?'':t).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); },
  // Linha pequena "foto + @vendedor" que aparece por baixo de cada cartão.
  // Produtos da própria loja (sem seller_id) mostram "3W Oficial".
  sellerRowHTML(p){
    const e = this.escHTML.bind(this);
    if(p && p.seller_id && p.seller_username){
      const nome = p.seller_name || p.seller_username;
      const ok = p.seller_avatar && /^https?:\/\//i.test(p.seller_avatar);
      const av = ok ? `<img src="${e(p.seller_avatar)}" alt="">` : `<span>${e(String(nome).trim().charAt(0).toUpperCase() || '?')}</span>`;
      return `<a class="prod-seller" href="perfil.html?u=${encodeURIComponent(p.seller_username)}" aria-label="Vendedor ${e(nome)}"><i class="ps-av">${av}</i><b class="ps-name">@${e(p.seller_username)}</b></a>`;
    }
    return `<span class="prod-seller is-store"><i class="ps-av"><img src="../assets/logo-small.png" alt=""></i><b class="ps-name">3W Oficial</b></span>`;
  },


  // ---------- Conta obrigatória (carrinho / favoritos / avaliações) ----------
  PENDING_KEY:'rd_pending_action',

  // Guarda a ação que a pessoa queria fazer (ex: adicionar X ao carrinho)
  // para a repetir sozinha assim que ela iniciar sessão.
  setPendingAction(action){ try{ sessionStorage.setItem(this.PENDING_KEY, JSON.stringify(action)); }catch(e){} },
  consumePendingAction(){
    try{
      const raw = sessionStorage.getItem(this.PENDING_KEY);
      sessionStorage.removeItem(this.PENDING_KEY);
      return raw ? JSON.parse(raw) : null;
    }catch(e){ return null; }
  },

  async isLoggedIn(supabaseClient){
    if(!supabaseClient) return false;
    try{
      const { data:{ session } } = await supabaseClient.auth.getSession();
      return !!session;
    }catch(e){ return false; }
  },

  // Chamar antes de qualquer ação que exija conta (carrinho, favoritos,
  // avaliações). Se não houver sessão, guarda a ação pendente (opcional)
  // e manda para a página de conta, que a repete sozinha ao entrar.
  async requireAccount(supabaseClient, pendingAction){
    const logado = await this.isLoggedIn(supabaseClient);
    if(logado) return true;
    if(pendingAction) this.setPendingAction(pendingAction);
    const aviso = pendingAction?.type === 'toggle-fav'
      ? 'Precisas de criar conta (ou entrar) para guardar favoritos'
      : 'Precisas de criar conta (ou entrar) para adicionar ao carrinho';
    this.showToast(aviso, 1800);
    const next = encodeURIComponent(location.pathname.split('/').pop() + location.search);
    setTimeout(()=>{ location.href = 'conta.html?next=' + next; }, 1600);
    return false;
  },

  renderStars(rating){
    const r = Math.round(Number(rating) || 0);
    return Array.from({length:5}).map((_,i)=> i < r ? '★' : '☆').join('');
  },

  // ---------- Notificação simples ----------
  showToast(msg, duracaoMs){
    let el = document.getElementById('global-toast');
    if(!el){ el = document.createElement('div'); el.id='global-toast'; el.className='toast'; document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(window.__rdToastTimer);
    window.__rdToastTimer = setTimeout(()=> el.classList.remove('show'), duracaoMs || 2200);
  },

  // ---------- Pesquisa inteligente ----------
  // 1ª tentativa: correspondência direta no nome, marca ou categoria — já
  // sem distinguir acentos (ex: "tenis" encontra "Ténis").
  // Se nada corresponder diretamente, entra a tolerância a erros de escrita:
  // compara cada palavra pesquisada com as palavras dos produtos por
  // distância de edição (letras trocadas, a mais, em falta ou erradas),
  // para o cliente encontrar o que procura mesmo escrevendo tudo mal.
  _normalizarTexto(str){
    return (str || '').toString().toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // remove acentos
  },
  // Distância de edição (Damerau-Levenshtein) — quantas letras é preciso
  // mudar, apagar, inserir ou trocar de posição (ex: "vasn"→"vans") para
  // transformar uma palavra na outra. 0 = iguais.
  _distanciaEdicao(a, b){
    if(a === b) return 0;
    const m = a.length, n = b.length;
    if(!m) return n;
    if(!n) return m;
    const d = Array.from({length:m+1}, ()=> new Array(n+1).fill(0));
    for(let i=0; i<=m; i++) d[i][0] = i;
    for(let j=0; j<=n; j++) d[0][j] = j;
    for(let i=1; i<=m; i++){
      for(let j=1; j<=n; j++){
        const custo = a[i-1] === b[j-1] ? 0 : 1;
        d[i][j] = Math.min(
          d[i-1][j] + 1,      // apagar
          d[i][j-1] + 1,      // inserir
          d[i-1][j-1] + custo // substituir
        );
        if(i>1 && j>1 && a[i-1]===b[j-2] && a[i-2]===b[j-1]){
          d[i][j] = Math.min(d[i][j], d[i-2][j-2] + 1); // trocar duas letras adjacentes
        }
      }
    }
    return d[m][n];
  },
  // Quantos erros de escrita se toleram numa palavra, conforme o seu tamanho
  // (palavras curtas toleram menos, para não gerar resultados aleatórios).
  _toleranciaErros(tamanho){
    if(tamanho <= 3) return 0;
    if(tamanho <= 5) return 1;
    if(tamanho <= 8) return 2;
    return 3;
  },
  searchProducts(query, products){
    const norm = this._normalizarTexto.bind(this);
    const q = norm(query).trim();
    if(!q) return { exact:[], suggestions:[] };

    const haystackDe = p => norm(`${p.name} ${p.brand||''} ${p.category||''}`);

    const exact = products.filter(p => haystackDe(p).includes(q));
    if(exact.length) return { exact, suggestions:[] };

    const qWords = q.split(/\s+/).filter(Boolean);
    const scored = products.map(p=>{
      const hay = haystackDe(p);
      const hayWords = hay.split(/\s+/).filter(Boolean);
      let score = 0;
      qWords.forEach(w=>{
        if(hay.includes(w)){ score += 3; return; } // substring direta (já sem acentos)
        // procura a palavra do produto mais parecida com a palavra pesquisada
        let melhorDist = Infinity;
        hayWords.forEach(hw=>{
          const d = this._distanciaEdicao(w, hw);
          if(d < melhorDist) melhorDist = d;
        });
        const tolerancia = this._toleranciaErros(w.length);
        if(melhorDist <= tolerancia){
          score += Math.max(1, 3 - melhorDist); // quanto menos erros, maior a pontuação
        } else if(w.length >= 3 && hayWords.some(hw => hw.startsWith(w.slice(0,3)))){
          score += 1; // reserva: pelo menos começam igual
        }
      });
      return { p, score };
    }).filter(s=>s.score>0).sort((a,b)=>b.score-a.score);

    return { exact:[], suggestions: scored.slice(0,6).map(s=>s.p) };
  },

  // ---------- Conteúdo do site (aplicado pelo painel de gestão) ----------
  // Lê a tabela site_settings e atualiza nome, slogan, textos de destaque,
  // rodapé, contactos e links de redes sociais em qualquer página que tenha
  // estas classes no HTML. Chamar depois de criar o cliente `supabase`.
  async applySiteSettings(supabaseClient){
    const destaqueSection = document.querySelector('.highlight-section');
    if(destaqueSection) destaqueSection.hidden = true;
    // Mostra imediatamente o último anúncio conhecido enquanto o Supabase
    // responde. Assim um refresh lento não deixa a home desorganizada/vazia.
    let cachedSettings = null;
    try{ cachedSettings = JSON.parse(localStorage.getItem('rdSiteSettingsCache') || 'null'); }catch(e){}
    if(cachedSettings && destaqueSection){
      const cachedVideo = Array.isArray(cachedSettings.destaques_video) && cachedSettings.destaques_video[0]?.video
        ? cachedSettings.destaques_video[0] : (cachedSettings.destaque_video_url ? { video:cachedSettings.destaque_video_url } : null);
      if(cachedVideo){
        destaqueSection.hidden = false;
        const video = document.getElementById('highlightVideo');
        if(video && !video.currentSrc){ video.src = cachedVideo.video; video.muted = true; video.autoplay = true; video.load(); const p = video.play(); if(p && p.catch) p.catch(()=>{}); }
        document.querySelectorAll('.js-destaque-titulo').forEach(el=> el.textContent = cachedVideo.titulo || cachedSettings.destaque_titulo || '');
        document.querySelectorAll('.js-destaque-descricao').forEach(el=> el.textContent = cachedVideo.descricao || cachedSettings.destaque_descricao || '');
      }
    }
    if(!supabaseClient) return;
    try{
      const { data } = await supabaseClient.from('site_settings').select('*').eq('id',1).single();
      if(!data) return;
      try{ localStorage.setItem('rdSiteSettingsCache', JSON.stringify(data)); }catch(e){}
      // Para ficheiros públicos do Storage, variar a URL por atualização evita
      // que o browser/CDN reutilize uma fotografia ou vídeo substituído no mesmo caminho.
      const mediaAtual = url=>{
        if(!url || typeof url!=='string') return url;
        try{
          const u = new URL(url, location.href);
          if(/(^|\.)supabase\.co$/i.test(u.hostname) && /\/storage\/v1\/object\/public\//.test(u.pathname) && !u.searchParams.has('token'))
            u.searchParams.set('3w_rev', String(data.updated_at || Date.now()));
          return u.href;
        }catch(e){ return url; }
      };
      // O 3W é um mercado (não uma loja): textos antigos guardados no painel
      // com "loja"/"store" são trocados automaticamente pela versão de mercado.
      const semLoja = (t)=> typeof t !== 'string' ? t : t
        .replace(/3w\s*store/gi, '3W')
        .replace(/^loja\s*online$/i, 'Mercado & Entretenimento')
        .replace(/\bna loja\b/gi, 'no mercado').replace(/\bda loja\b/gi, 'do mercado')
        .replace(/\bà loja\b/gi, 'ao mercado').replace(/\bloja\b/gi, 'mercado');
      ['nome_site','slogan','hero_titulo','hero_descricao','rodape_texto'].forEach(k=>{ if(data[k]) data[k] = semLoja(data[k]); });
      if(data.nome_site && /^3w$/i.test(data.nome_site.trim())) data.nome_site = '3W';
      // Textos antigos de loja no topo da página inicial → versão de mercado
      if(/^qualidade que combina contigo\.?$/i.test((data.hero_titulo||'').trim())) data.hero_titulo = 'Compra, vende e diverte-te.';
      if(/^encontra os melhores produtos com entrega r[aá]pida/i.test((data.hero_descricao||'').trim())) data.hero_descricao = 'O 3W é o mercado onde qualquer pessoa vende e compra com segurança — nós somos o intermediário. E é também o lugar para amigos e famílias, porque o lucro também pode vir do entretenimento.';

      if(data.nome_site) document.querySelectorAll('.js-site-name').forEach(el=> el.textContent = data.nome_site);
      if(data.slogan) document.querySelectorAll('.js-site-slogan').forEach(el=> el.textContent = data.slogan);
      if(data.hero_titulo) document.querySelectorAll('.js-hero-titulo').forEach(el=> el.textContent = data.hero_titulo);
      if(data.hero_descricao) document.querySelectorAll('.js-hero-descricao').forEach(el=> el.textContent = data.hero_descricao);

      if(data.logo_url) document.querySelectorAll('.js-site-logo').forEach(el=> el.src = data.logo_url);

      // Carrossel do hero — quantas fotos o Admin tiver adicionado, a passar de 2,5 em 2,5s
      const heroBg = document.getElementById('heroBg');
      const heroDots = document.getElementById('heroDots');
      const imagens = Array.isArray(data.hero_images) && data.hero_images.length ? data.hero_images : (data.hero_url ? [data.hero_url] : null);
      if(heroBg && imagens && imagens.length){
        heroBg.innerHTML = imagens.map((url,i)=> `<img class="js-hero-image${i===0?' active':''}" src="${mediaAtual(url)}" alt="">`).join('');
        if(heroDots) heroDots.innerHTML = imagens.map((_,i)=> `<span class="${i===0?'active':''}" onclick="RD.heroGoTo(${i})"></span>`).join('');
        if(imagens.length > 1) RD.startHeroCarousel(imagens.length);
      } else if(heroBg && data.hero_url){
        document.querySelectorAll('.js-hero-image').forEach(el=> el.src = mediaAtual(data.hero_url));
      }

      // Vídeo de destaque (secção "Destaque" da página inicial)
      if(Array.isArray(data.faixa_itens)){
        const f = data.faixa_itens.filter(i=> i && (i.titulo || i.subtitulo));
        if(f.length) this.montarFaixa(f);
      }
      const listaDestaques = Array.isArray(data.destaques_video)
        ? data.destaques_video.filter(d=> d && d.video).map(d=>Object.assign({},d,{video:mediaAtual(d.video)})) : [];
      const temVideoDestaque = listaDestaques.length > 0 || !!data.destaque_video_url;
      if(listaDestaques.length){
        this.montarDestaques(listaDestaques);   // vários destaques, com setas ‹ ›
      } else if(data.destaque_video_url){
        document.querySelectorAll('#highlightVideo').forEach(el=>{ el.src = mediaAtual(data.destaque_video_url); el.load(); });
      } else {
        document.querySelectorAll('#highlightVideo').forEach(el=>{ el.pause(); el.removeAttribute('src'); el.load(); });
      }
      if(!listaDestaques.length){
        document.querySelectorAll('.js-destaque-titulo').forEach(el=> el.textContent = data.destaque_titulo || '');
        document.querySelectorAll('.js-destaque-descricao').forEach(el=> el.textContent = data.destaque_descricao || '');
        document.querySelectorAll('.js-destaque-preco').forEach(el=> el.textContent = data.destaque_preco ? Number(data.destaque_preco).toLocaleString('pt-PT') + ' Kz' : '');
      }
      if(destaqueSection) destaqueSection.hidden = !temVideoDestaque;

      // Cores do site (definidas no painel de gestão, em "Conteúdo do site")
      // O tema Preto & Dourado está fixo no CSS (assets/theme-black-gold.css).
      // Para voltar a deixar o painel mudar as cores, põe esta constante a true.
      const USAR_CORES_DO_PAINEL = false;
      const raiz = USAR_CORES_DO_PAINEL ? document.documentElement.style : { setProperty(){} };
      if(data.cor_destaque) raiz.setProperty('--gold', data.cor_destaque);
      if(data.cor_destaque_clara) raiz.setProperty('--gold-light', data.cor_destaque_clara);
      if(data.cor_fundo) raiz.setProperty('--bg', data.cor_fundo);
      if(data.cor_fundo_2) raiz.setProperty('--bg-2', data.cor_fundo_2);
      if(data.cor_superficie) raiz.setProperty('--surface', data.cor_superficie);

      const footerCopy = document.getElementById('footer-copy');
      if(footerCopy){
        const nome = data.nome_site || '3W';
        const texto = data.rodape_texto || 'Todos os direitos reservados.';
        footerCopy.textContent = `© ${new Date().getFullYear()} ${nome} — ${texto}`;
      }

      if(data.contacto_whatsapp){
        const numero = data.contacto_whatsapp.replace(/\D/g,'');
        document.querySelectorAll('.js-whatsapp-float, .js-social-whatsapp').forEach(el=> el.href = `https://wa.me/${numero}`);
      }
      if(data.redes_instagram) document.querySelectorAll('.js-social-instagram').forEach(el=> el.href = data.redes_instagram);
      if(data.redes_facebook) document.querySelectorAll('.js-social-facebook').forEach(el=> el.href = data.redes_facebook);
    }catch(e){ console.warn('Não foi possível aplicar o conteúdo do site.', e); }
  },

  // ---------- Faixa de textos que desliza na página inicial (editável no manager) ----------
  montarFaixa(lista){
    const track = document.querySelector('.feature-track');
    if(!track) return;
    const svg = d => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
    const ICONES = [
      svg('<rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle>'),
      svg('<circle cx="12" cy="12" r="10"></circle><polyline points="8 12.5 11 15.5 16 9"></polyline>'),
      svg('<rect x="1" y="4" width="22" height="16" rx="2"></rect><line x1="1" y1="9" x2="23" y2="9"></line>'),
      svg('<path d="M3 14v-3a9 9 0 0 1 18 0v3"></path><path d="M21 14a2 2 0 0 1-2 2h-1v-5h1a2 2 0 0 1 2 2z"></path><path d="M3 14a2 2 0 0 0 2 2h1v-5H5a2 2 0 0 0-2 2z"></path>')
    ];
    let base = lista.slice();
    while(base.length < 4) base = base.concat(lista);          // nunca fica com espaços vazios
    const item = (it, i, oculto) => `<div class="feature-item"${oculto ? ' aria-hidden="true"' : ''}><span class="fi-ic">${ICONES[i % 4]}</span><div><h5>${this.escHTML(it.titulo || '')}</h5><p>${this.escHTML(it.subtitulo || '')}</p></div></div>`;
    track.innerHTML = base.map((it,i)=> item(it,i,false)).join('') + base.map((it,i)=> item(it,i,true)).join('');
  },

  // ---------- Destaques em vídeo (quantos o manager quiser, com setas ‹ ›) ----------
  _dest: [], _destI: 0,
  montarDestaques(lista){
    this._dest = lista; this._destI = 0;
    const video = document.getElementById('highlightVideo');
    if(!video) return;
    const varios = lista.length > 1;
    ['hlPrev','hlNext'].forEach(id=>{ const b = document.getElementById(id); if(b) b.hidden = !varios; });
    const dots = document.getElementById('hlDots');
    if(dots) dots.innerHTML = varios ? lista.map((_,i)=> `<span onclick="RD.destaqueIr(${i})"></span>`).join('') : '';
    video.loop = !varios;                       // com vários, passa ao seguinte quando acaba
    video.onended = varios ? ()=> this.destaqueMover(1) : null;
    const box = video.closest('.highlight-video-box');
    if(box && varios && !box._swipe){
      box._swipe = true; let x0 = null;
      box.addEventListener('touchstart', e=>{ x0 = e.touches[0].clientX; }, { passive:true });
      box.addEventListener('touchend', e=>{ if(x0===null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if(Math.abs(dx) > 45) this.destaqueMover(dx < 0 ? 1 : -1); }, { passive:true });
    }
    this.destaqueIr(0, true);
  },
  destaqueMover(d){ const n = this._dest.length; if(n) this.destaqueIr((this._destI + d + n) % n); },
  destaqueIr(i, primeiro){
    const d = this._dest[i]; if(!d) return;
    this._destI = i;
    const video = document.getElementById('highlightVideo');
    if(video){ video.src = d.video; video.load(); const pr = video.play(); if(pr && pr.catch) pr.catch(()=>{}); }
    document.querySelectorAll('.js-destaque-titulo').forEach(el=> el.textContent = d.titulo || '');
    document.querySelectorAll('.js-destaque-descricao').forEach(el=> el.textContent = d.descricao || '');
    document.querySelectorAll('.js-destaque-preco').forEach(el=>{
      const n = Number(d.preco);
      el.textContent = d.preco && n ? n.toLocaleString('pt-PT') + ' Kz' : '';
      el.style.display = d.preco && n ? '' : 'none';
    });
    document.querySelectorAll('#hlDots span').forEach((dot,idx)=> dot.classList.toggle('active', idx===i));
  },

  // ---------- Carrossel do hero (várias fotos, troca a cada 2,5s) ----------
  _heroIndex: 0,
  _heroTimer: null,
  startHeroCarousel(total){
    clearInterval(this._heroTimer);
    this._heroTimer = setInterval(()=> this.heroGoTo((this._heroIndex + 1) % total), 2500);
  },
  heroGoTo(i){
    this._heroIndex = i;
    document.querySelectorAll('#heroBg .js-hero-image').forEach((img,idx)=> img.classList.toggle('active', idx===i));
    document.querySelectorAll('#heroDots span').forEach((dot,idx)=> dot.classList.toggle('active', idx===i));
  },

  // ---------- Cartão de produto (partilhado com categoria.html / secao.html) ----------
  prodImgMarkup(imgMain, imgHover, emoji){
    if(imgMain && imgHover) return `<img class="prod-img-main" src="${imgMain}"><img class="prod-img-hover" src="${imgHover}">`;
    if(imgMain) return `<img class="prod-img-main" src="${imgMain}" style="width:100%;height:100%;object-fit:cover;">`;
    return emoji || '📦';
  },
  productCardHTML(p){
    return `
      <div class="prod-card" data-id="${p.id}">
        <div class="prod-img">
          ${this.prodImgMarkup(p.image_url, p.image_url_hover, IMG_PLACEHOLDER_SVG)}
          ${p.tag ? `<span class="prod-tag">${p.tag}</span>` : ''}
          <div class="prod-fav" onclick="toggleFav(this)">${this.isFavorite(p.id) ? '❤️' : '♡'}</div>
        </div>
        <div class="prod-body">
          <div class="prod-name">${p.name}</div>
          ${p.category_name ? `<div class="prod-category">${this.escHTML(p.category_name)}</div>` : ''}
          <div class="prod-brand">${p.brand || ''}</div>
          <div class="prod-price-row">
            <span class="prod-price">${Number(p.price).toLocaleString('pt-PT')} Kz</span>
            <div class="prod-add" onclick="addToCartFromCard(this)">+</div>
          </div>
          ${this.sellerRowHTML(p)}
        </div>
      </div>`;
  },

  // ---------- Categorias da página inicial ----------
  // Lê a tabela `categories` (a mesma usada no painel de gestão para os
  // produtos) e, se tiver categorias com imagem, substitui os cartões fixos
  // da página inicial (#catGrid) pelas categorias reais do mercado. Cada
  // cartão abre categoria.html com os produtos filtrados por essa categoria.
  async loadHomeCategories(supabaseClient){
    const grid = document.getElementById('catGrid');
    if(!grid || !supabaseClient) return;
    try{
      const { data, error } = await supabaseClient.from('categories').select('*').order('name');
      if(error || !data || !data.length) return; // mantém o estado vazio sem categorias fictícias
      const categorias = data.filter(c=>c && c.active !== false);
      if(!categorias.length){ grid.innerHTML=''; return; }
      grid.innerHTML = categorias.map(c=>{
        const nome = this.escHTML(c.name || 'Categoria');
        const imagem = c.image_url
          ? `<img class="cat-thumb" src="${this.escHTML(c.image_url)}" alt="${nome}">`
          : `<div class="emoji">${this.escHTML(c.emoji || '🛍️')}</div>`;
        return `<a href="categoria.html?id=${encodeURIComponent(c.id)}&nome=${encodeURIComponent(c.name || '')}" class="cat-card">${imagem}<div class="label">${nome}</div></a>`;
      }).join('');
    }catch(e){ console.warn('Não foi possível carregar as categorias.', e); }
  },

  // ---------- Barras editáveis da página inicial (Destaques/Vendidos/Novidades) ----------
  // Aplica os títulos escolhidos no painel (tabela home_sections) aos
  // cabeçalhos de cada barra, e a descrição (usada pelo combo "duo"), se existirem.
  async applyHomeSectionTitles(supabaseClient){
    if(!supabaseClient) return;
    try{
      const { data } = await supabaseClient.from('home_sections').select('*');
      if(!data) return;
      data.forEach(s=>{
        const h2 = document.getElementById(`secTitle-${s.slug}`);
        const eyebrow = document.getElementById(`secEyebrow-${s.slug}`);
        const desc = document.getElementById(`secDesc-${s.slug}`);
        if(h2 && s.title) h2.textContent = s.title;
        if(eyebrow && s.eyebrow) eyebrow.textContent = s.eyebrow;
        if(desc && s.description) desc.textContent = s.description;
      });
    }catch(e){ /* mantém os títulos fixos como reserva */ }
  },

  // Vai buscar os produtos de uma barra: primeiro tenta os escolhidos à
  // mão no painel (home_section_products); se não houver nenhum, devolve
  // null para quem chamou continuar com o comportamento automático.
  async getCuratedSectionProducts(supabaseClient, slug, limit){
    if(!supabaseClient) return null;
    try{
      let q = supabaseClient.from('home_section_products')
        .select('position, products(*)')
        .eq('section_slug', slug)
        .order('position', { ascending:true });
      if(limit) q = q.limit(limit);
      const { data, error } = await q;
      if(error || !data || data.length === 0) return null;
      return data.map(row=> row.products).filter(Boolean);
    }catch(e){ return null; }
  },

  // ---------- Estados da encomenda (usado no mercado e no painel) ----------
  ORDER_STATUSES: ['recebido','confirmado','em_preparacao','enviado','entregue','cancelado'],
  statusLabel(status){
    const nomes = {
      recebido:'Recebido', confirmado:'Pagamento confirmado', em_preparacao:'Em preparação',
      enviado:'Enviado', entregue:'Entregue', cancelado:'Cancelado'
    };
    return nomes[status] || status;
  },
  statusStep(status){
    return this.ORDER_STATUSES.indexOf(status);
  },

  // ---------- Depoimentos da página inicial ----------
  // Lê a tabela `testimonials` (geridas no painel, incluindo avaliações de
  // produtos "destacadas" a partir do separador Avaliações). Se estiver
  // vazia ou a tabela ainda não existir, mantém os 3 cartões fixos do HTML.
  async loadTestimonials(supabaseClient){
    const grid = document.getElementById('testimonialGrid');
    if(!grid || !supabaseClient) return;
    try{
      const { data, error } = await supabaseClient.from('testimonials').select('*').order('created_at', { ascending:false }).limit(6);
      if(error || !data || !data.length) return; // mantém os depoimentos fixos como reserva
      grid.innerHTML = data.map(t=>{
        const estrelas = '⭐'.repeat(Math.max(1, Math.min(5, t.stars || 5)));
        const local = t.location ? `, ${t.location}` : '';
        return `<div class="testimonial-card">
          <div class="t-stars">${estrelas}</div>
          <p>"${t.text}"</p>
          <div class="t-author">— ${t.author}${local}</div>
        </div>`;
      }).join('');
    }catch(e){ console.warn('Não foi possível carregar os depoimentos.', e); }
  }
};

document.addEventListener('DOMContentLoaded', ()=> RD.updateBadges());

// Carrega o módulo Push, que apresenta um convite explícito a utilizadores autenticados.
(function(){
  try{
    var base = (document.currentScript && document.currentScript.src) || '';
    if(!base) return;
    var el = document.createElement('script');
    el.src = base.replace(/store-common\.js.*$/, 'push-auto.js');
    document.head.appendChild(el);
  }catch(e){}
})();
