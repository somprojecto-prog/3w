/* ===========================================================
   3W — Partilhar vídeo ou produto para o Status do WhatsApp / Stories do Instagram
   • Vídeo: partilha o ficheiro de vídeo com uma pequena marca "3W · @vendedor" no canto
     (a marca é gravada no vídeo; demora o tempo do vídeo — há a opção "sem marca, mais rápido").
   • Produto: gera um cartão vertical 9:16 (foto, nome, preço, vendedor e marca 3W).
   • Usa a partilha do telemóvel (Web Share com ficheiros). Se o aparelho não deixar,
     guarda o ficheiro para o escolheres na galeria.
   • A legenda leva sempre o link para o item no 3W.

   Uso:  RDShare.abrir({ tipo:'video'|'produto', id, texto, preco, videoUrl, imagemUrl, vendedor, link })
   =========================================================== */
(function(){
  var el = document.currentScript;
  var BASE = ((el && el.src) || '').replace(/partilha\.js.*$/, '');

  var CSS =
    '#rds-scrim{position:fixed;inset:0;background:rgba(0,0,0,.72);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);z-index:2147483000;opacity:0;transition:opacity .2s}' +
    '#rds-scrim.on{opacity:1}' +
    '#rds{position:fixed;left:0;right:0;bottom:0;z-index:2147483001;max-width:520px;margin:0 auto;background:radial-gradient(ellipse at 15% 0%,rgba(212,175,55,.12),transparent 42%),linear-gradient(160deg,#171610,#0b0b0b 58%);border:1px solid rgba(212,175,55,.3);border-bottom:0;' +
      'border-radius:26px 26px 0 0;padding:12px 20px calc(20px + env(safe-area-inset-bottom,0px));transform:translateY(105%);transition:transform .25s cubic-bezier(.2,.8,.2,1);color:#f3efe2;' +
      'font-family:Inter,system-ui,sans-serif;max-height:92vh;max-height:92dvh;overflow:auto;box-shadow:0 -22px 60px rgba(0,0,0,.58)}' +
    '#rds.on{transform:none}' +
    '#rds .grip{width:40px;height:4px;border-radius:2px;background:linear-gradient(90deg,#6f5c23,#d4af37);margin:0 auto 13px}' +
    '#rds .head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:7px}' +
    '#rds .brand{display:flex;align-items:center;gap:11px;min-width:0}' +
    '#rds .mark{width:42px;height:42px;flex:none;display:grid;place-items:center;border-radius:14px;background:linear-gradient(145deg,#f1d77a,#c39a29);color:#120f06;font-size:13px;font-weight:900;letter-spacing:-.05em;box-shadow:0 6px 18px rgba(212,175,55,.18)}' +
    '#rds .kicker{display:block;color:#d4af37;font-size:9.5px;font-weight:800;letter-spacing:.13em;margin-bottom:2px}' +
    '#rds h3{font-family:Fraunces,Georgia,serif;font-size:23px;line-height:1.12;margin:0;color:#fff}' +
    '#rds .x{width:36px;height:36px;flex:none;border:1px solid rgba(255,255,255,.1);border-radius:50%;background:rgba(255,255,255,.06);color:#ddd;font-size:23px;line-height:1}' +
    '#rds .intro{color:#b9b39d;font-size:13px;line-height:1.45;margin:0 0 14px;padding-left:53px}' +
    '#rds .pv{display:flex;gap:13px;align-items:center;background:linear-gradient(110deg,rgba(255,255,255,.075),rgba(255,255,255,.025));border:1px solid rgba(212,175,55,.22);border-radius:18px;padding:10px;margin-bottom:14px}' +
    '#rds .pv .im{width:62px;height:82px;position:relative;overflow:hidden;border-radius:12px;background:#080808 center/cover no-repeat;flex:none;border:1px solid rgba(241,215,122,.45);box-shadow:0 6px 16px rgba(0,0,0,.32)}' +
    '#rds .pv .media{position:absolute;left:5px;bottom:5px;padding:4px 6px;border-radius:6px;background:rgba(0,0,0,.78);color:#f1d77a;font-size:8px;font-weight:800;letter-spacing:.08em}' +
    '#rds .pv .copy{min-width:0;display:flex;flex-direction:column;gap:4px}' +
    '#rds .pv .eyebrow{color:#d4af37;font-size:9px;font-weight:800;letter-spacing:.1em;text-transform:uppercase}' +
    '#rds .pv b{display:block;font-size:14.5px;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}' +
    '#rds .pv .copy>span:not(.eyebrow){color:#c1baa5;font-size:12px}' +
    '#rds .pv small{color:#8f8975;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#rds .st{font-size:12px;color:#c4bdab;min-height:18px;margin:0 0 7px;text-align:center}' +
    '#rds .bar{height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;margin:0 0 13px}' +
    '#rds .bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#F1D77A,#D4AF37);transition:width .2s}' +
    '#rds button{display:block;width:100%;border:0;border-radius:14px;padding:14px;font-weight:800;font-size:14px;margin:0 0 9px;cursor:pointer;font-family:inherit;transition:transform .16s,filter .16s}' +
    '#rds button:active{transform:scale(.985)}' +
    '#rds .pri{position:relative;background:linear-gradient(115deg,#f4df9b,#d4af37 65%,#b68d21);color:#100d04;box-shadow:0 8px 22px rgba(212,175,55,.16);font-size:14.5px}' +
    '#rds .pri:before{content:"↗";display:inline-grid;place-items:center;width:23px;height:23px;margin-right:8px;border-radius:50%;background:rgba(0,0,0,.12);font-size:16px;vertical-align:middle}' +
    '#rds .pri[disabled]{opacity:.45}' +
    '#rds .sec{background:rgba(255,255,255,.035);border:1px solid rgba(212,175,55,.32);color:#f1d77a}' +
    '#rds .sec[disabled]{opacity:.4}' +
    '#rds .fecha{background:transparent;color:#8f8975;font-weight:600;margin:2px 0 0;padding:9px}' +
    '#rds [hidden]{display:none !important}' +
    '#rds .gt{font-size:11px;font-weight:800;letter-spacing:.06em;color:#f1d77a;margin:16px 0 9px}' +
    '#rds .tl{background:transparent;border:0;padding:0;margin:0;width:auto;display:flex;flex-direction:column;align-items:center;gap:7px;color:#d9d4c0;font-size:11px;font-weight:600;font-family:inherit;-webkit-tap-highlight-color:transparent}' +
    '#rds .tl i{width:58px;height:58px;border-radius:14px;display:block;overflow:hidden;font-style:normal;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 6px 14px rgba(0,0,0,.34);transition:transform .16s}' +
    '#rds .tl i svg{display:block;width:100%;height:100%}' +
    '#rds .tl:active i{transform:scale(.92)}' +
    '#rds .apps{display:flex;gap:16px;overflow-x:auto;padding:4px 4px 10px;margin:0 -4px 4px;scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 92%,transparent);mask-image:linear-gradient(90deg,#000 92%,transparent)}' +
    '#rds .apps::-webkit-scrollbar{display:none}' +
    '#rds .apps .tl{flex:none;width:64px;scroll-snap-align:start}' +
    '#rds .acoes{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);border-radius:16px;overflow:hidden;margin:0 0 12px}' +
    '#rds .acoes .tl{flex-direction:row;width:100%;gap:13px;padding:10px 14px;font-size:14px;font-weight:600;color:#f3efe2;justify-content:flex-start;text-align:left}' +
    '#rds .acoes .tl+.tl{border-top:1px solid rgba(255,255,255,.07)}' +
    '#rds .acoes .tl i{width:34px;height:34px;border-radius:9px;flex:none}' +
    '#rds .acoes .tl:after{content:"\\203A";margin-left:auto;color:#8f8975;font-size:22px;line-height:1}' +
    '#rds .acoes .tl:active{background:rgba(255,255,255,.07)}' +
    '@media(min-width:700px){#rds{top:50%;bottom:auto;left:50%;right:auto;width:min(520px,calc(100vw - 32px));border:1px solid rgba(212,175,55,.3);border-radius:26px;padding:18px 22px 20px;transform:translate(-50%,calc(-50% + 22px));opacity:0}#rds.on{transform:translate(-50%,-50%);opacity:1}#rds-scrim.on{opacity:1}}' +
    '@media(max-height:680px){#rds{max-height:88vh;max-height:88dvh;padding-top:9px;padding-bottom:calc(12px + env(safe-area-inset-bottom,0px))}#rds .pv{padding:7px;margin-bottom:9px}#rds .pv .im{height:66px;width:52px}#rds .gt{margin-top:10px}#rds .g{gap:8px 4px}}';

  var UI = null, ATUAL = null, CACHE = {};

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
  function logoUrl(){ try{ var u = localStorage.getItem('rd_logo_url'); if(u) return u; }catch(e){} return BASE + 'logo-small.png'; }
  function fmtPreco(n){ try{ return Number(n).toLocaleString('pt-PT') + ' Kz'; }catch(e){ return n + ' Kz'; } }

  // Ícones das apps em vetor (SVG): nítidos em qualquer ecrã e sem depender de ficheiros externos
  var SV = function(corpo){ return '<svg viewBox="0 0 48 48" aria-hidden="true">' + corpo + '</svg>'; };
  var ICONES = {
    whatsapp: SV('<circle cx="24" cy="23.5" r="14" fill="none" stroke="#fff" stroke-width="2.8"/><path d="M10.2 38.5l2.3-8.6 6.3 6.3z" fill="#fff"/><path fill="#fff" d="M19.2 16.6c-.9 0-2.3 1.1-2.3 3.3 0 3.8 6 9.9 10.2 9.9 2.1 0 3.4-1.3 3.4-2.3 0-.5-.4-.8-.9-1l-2.5-1.1c-.5-.2-.9 0-1.2.4l-.9 1c-2.4-1.1-4.2-3-5.1-5.1l.9-.9c.4-.4.5-.8.3-1.3l-1.1-2.5c-.2-.5-.5-.4-.8-.4z"/>'),
    facebook: SV('<path fill="#fff" d="M26.6 40V26.6h4.3l.8-5.1h-5.1v-3c0-1.4.6-2.6 2.8-2.6h2.4v-4.6c-.4-.1-2-.3-3.8-.3-4 0-6.6 2.4-6.6 6.7v3.8h-4.4v5.1h4.4V40z"/>'),
    messenger: SV('<defs><linearGradient id="rdsMg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#00B2FF"/><stop offset="1" stop-color="#A334FA"/></linearGradient></defs><path fill="#fff" d="M24 9C15.7 9 9 15.2 9 23c0 4.3 2 8.1 5.2 10.6V39l5.2-2.9c1.4.4 3 .6 4.6.6 8.3 0 15-6.2 15-14S32.3 9 24 9z"/><path fill="url(#rdsMg)" d="M14.8 27.6l6.6-7 3.6 3.6 6.4-3.6-6.7 7-3.6-3.5z"/>'),
    telegram: SV('<path fill="#fff" d="M10.6 23.4l25.6-9.9c1.2-.4 2.2.3 1.8 2l-4.4 20.6c-.3 1.5-1.2 1.8-2.4 1.1l-6.7-4.9-3.2 3.1c-.4.4-.7.6-1.4.6l.5-6.8 12.3-11.1c.5-.5-.1-.7-.8-.3l-15.2 9.6-6.5-2c-1.4-.4-1.5-1.4.4-2z"/>'),
    x: SV('<path fill="#fff" d="M12.5 12.5h7.3l15.7 23h-7.3z"/><path d="M35 12.5L25.4 23.6M13 35.5l9.6-11" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none"/>'),
    linkedin: SV('<rect x="11.5" y="18.5" width="5.2" height="17" rx="1.2" fill="#fff"/><circle cx="14.1" cy="13.6" r="3.1" fill="#fff"/><path fill="#fff" d="M21 18.5h4.9v2.3c.8-1.4 2.6-2.7 5.2-2.7 5.1 0 6.4 3.2 6.4 7.7v9.7h-5.2V27c0-2-.1-3.9-2.7-3.9s-3 1.8-3 3.8v8.6H21z"/>'),
    email: SV('<rect x="10.5" y="14" width="27" height="20" rx="3.4" fill="#fff"/><path d="M12 16.5l12 9.2 12-9.2" stroke="#1B6FEA" stroke-width="2.4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>'),
    sms: SV('<ellipse cx="24" cy="22" rx="14" ry="10.6" fill="#fff"/><path d="M13.6 29.4c.2 3-1.4 5.4-3.6 6.9 3.6.3 6.5-1 8.6-3z" fill="#fff"/>'),
    copiar: SV('<g fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 27.4l6.8-6.8"/><path d="M26.2 17.6l2.4-2.4a5.2 5.2 0 017.4 7.4l-2.4 2.4"/><path d="M21.8 30.4l-2.4 2.4a5.2 5.2 0 01-7.4-7.4l2.4-2.4"/></g>')
  };
  var APPS = [
    ['whatsapp', 'WhatsApp', '#25D366'],
    ['facebook', 'Facebook', '#1877F2'],
    ['messenger', 'Messenger', 'linear-gradient(135deg,#00B2FF,#A334FA 62%,#FF5C87)'],
    ['telegram', 'Telegram', 'linear-gradient(180deg,#37AEE2,#1E96C8)'],
    ['x', 'X', '#000'],
    ['linkedin', 'LinkedIn', '#0A66C2']
  ];
  var ACOES = [
    ['copiar', 'Copiar link', '#48484A'],
    ['sms', 'Mensagem', 'linear-gradient(180deg,#5BE16C,#1EC34A)'],
    ['email', 'E-mail', 'linear-gradient(180deg,#4FA8F8,#1B6FEA)']
  ];
  function tile(t){ return '<button class="tl" data-r="' + t[0] + '" aria-label="' + t[1] + '"><i style="background:' + t[2] + '">' + ICONES[t[0]] + '</i><span>' + t[1] + '</span></button>'; }
  function gradeHTML(){
    return '<div class="gt">Enviar para</div><div class="apps">' + APPS.map(tile).join('') + '</div>' +
           '<div class="gt">Mais</div><div class="acoes">' + ACOES.map(tile).join('') + '</div>';
  }

  function montar(){
    if(UI) return UI;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var sc = document.createElement('div'); sc.id = 'rds-scrim'; sc.hidden = true;
    var sh = document.createElement('div'); sh.id = 'rds'; sh.hidden = true;
    sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
    sh.innerHTML =
      '<div class="grip"></div><div class="head"><div class="brand"><span class="mark">3W</span><div><span class="kicker">PARTILHA A DESCOBERTA</span><h3 id="rdsTitle">Partilha este momento</h3></div></div><button class="x" id="rdsClose" aria-label="Fechar">×</button></div>' +
      '<p class="intro" id="rdsIntro">Leva este vídeo a alguém que possa gostar.</p>' +
      '<div class="pv"><div class="im" id="rdsIm"><span class="media" id="rdsMedia">3W</span></div><div class="copy"><span class="eyebrow" id="rdsTypeLabel">NO 3W</span><b id="rdsTx"></b><span id="rdsTp"></span><small id="rdsBy"></small></div></div>' +
      '<div class="st" id="rdsSt"></div><div class="bar"><i id="rdsBar"></i></div>' +
      '<button class="pri" id="rdsPri" disabled>A preparar a partilha…</button>' +
      '<button class="sec" id="rdsRapido" hidden>Partilhar o vídeo original</button>' +
      '<button class="sec" id="rdsVid" hidden>Partilhar também o vídeo do produto</button>' +
      '<div id="rdsG">' + gradeHTML() + '</div>' +
      '<button class="sec" id="rdsLink">Mais opções de partilha…</button>' +
      '<button class="fecha" id="rdsX">Agora não</button>';
    document.body.appendChild(sc); document.body.appendChild(sh);
    sc.addEventListener('click', fechar);
    sh.querySelector('#rdsX').addEventListener('click', fechar);
    sh.querySelector('#rdsClose').addEventListener('click', fechar);
    UI = { sc: sc, sh: sh };
    return UI;
  }
  function q(id){ return document.getElementById(id); }
  function estado(txt, pct){ q('rdsSt').textContent = txt || ''; if(pct != null) q('rdsBar').style.width = Math.max(0, Math.min(100, pct)) + '%'; }

  function fechar(){
    if(!UI) return;
    if(ATUAL){ ATUAL.cancelado = true; try{ ATUAL.ctl.abort(); }catch(e){} if(ATUAL.parar) try{ ATUAL.parar(); }catch(e){} }
    UI.sh.classList.remove('on'); UI.sc.classList.remove('on');
    setTimeout(function(){ UI.sh.hidden = true; UI.sc.hidden = true; }, 230);
    ATUAL = null;
  }

  // ---------- ferramentas ----------
  function toast(t){ try{ if(window.toast) return window.toast(t); }catch(e){} }

  function guardar(file){
    var a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  async function partilharFicheiro(file, texto, titulo){
    try{
      if(navigator.canShare && navigator.canShare({ files:[file] })){
        await navigator.share({ files:[file], text:texto, title:titulo });
        return 'ok';
      }
    }catch(e){ if(e && e.name === 'AbortError') return 'cancelado'; }
    guardar(file); return 'guardado';
  }

  async function partilharLink(o){
    var url = o.link;
    if(navigator.share){ try{ await navigator.share({ title:o.texto || '3W', text:o.texto || '', url:url }); return; }catch(e){ if(e && e.name === 'AbortError') return; } }
    try{ await navigator.clipboard.writeText(url); toast('Link copiado'); }catch(e){ toast(url); }
  }

  function legenda(o, comVideo){
    if(o.tipo === 'produto' && !comVideo) return (o.texto || 'Produto') + '\n💰 ' + fmtPreco(o.preco) + (o.vendedor ? ' · @' + o.vendedor : '') + '\n🛒 Compra no 3W: ' + o.link;
    if(o.tipo === 'produto') return (o.texto || 'Produto') + '\n💰 ' + fmtPreco(o.preco) + '\n🛒 Compra no 3W: ' + o.link;
    return (o.texto ? o.texto + '\n\n' : '') + '🎬 Vê no 3W: ' + o.link;
  }

  async function baixar(url, onProg, sinal){
    var r = await fetch(url, { signal:sinal, mode:'cors' });
    if(!r.ok) throw new Error('http ' + r.status);
    var total = Number(r.headers.get('content-length')) || 0;
    var tipo = (r.headers.get('content-type') || 'video/mp4').split(';')[0];
    if(!r.body || !r.body.getReader){ var b = await r.blob(); return b.type ? b : new Blob([b], { type:tipo }); }
    var rd = r.body.getReader(), partes = [], lido = 0;
    for(;;){
      var x = await rd.read(); if(x.done) break;
      partes.push(x.value); lido += x.value.length; if(total && onProg) onProg(lido / total);
    }
    return new Blob(partes, { type:tipo });
  }

  function carregarImg(src){
    return new Promise(function(res, rej){
      var i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async';
      i.onload = function(){ res(i); }; i.onerror = function(){ rej(new Error('img')); }; i.src = src;
    });
  }

  function rr(g, x, y, w, h, r){
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function cobrir(g, img, x, y, w, h){
    var s = Math.max(w / img.width, h / img.height), dw = img.width * s, dh = img.height * s;
    g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
  function linhas(g, txt, maxW, maxL){
    var pal = String(txt || '').split(/\s+/), out = [], cur = '';
    for(var i = 0; i < pal.length; i++){
      var t = cur ? cur + ' ' + pal[i] : pal[i];
      if(g.measureText(t).width > maxW && cur){ out.push(cur); cur = pal[i]; if(out.length === maxL) break; } else cur = t;
    }
    if(out.length < maxL && cur) out.push(cur);
    if(out.length === maxL && pal.join(' ').length > out.join(' ').length){ out[maxL - 1] = out[maxL - 1].replace(/\s*\S*$/, '') + '…'; }
    return out;
  }

  // ---------- marca pequena (logo + 3W · @vendedor) ----------
  async function criarMarca(vendedor, escala){
    var logo = null; try{ logo = await carregarImg(logoUrl()); }catch(e){ try{ logo = await carregarImg(BASE + 'logo-small.png'); }catch(e2){} }
    var nome = vendedor ? '3W · @' + vendedor : '3W';
    var t = 30 * escala, pad = 12 * escala, ic = 44 * escala;
    var c = document.createElement('canvas'), g = c.getContext('2d');
    g.font = '800 ' + t + 'px Inter, system-ui, sans-serif';
    var w = Math.ceil(pad * 3 + ic + g.measureText(nome).width), h = Math.ceil(ic + pad * 2);
    c.width = w; c.height = h;
    g.fillStyle = 'rgba(0,0,0,.55)'; rr(g, 0, 0, w, h, h / 2); g.fill();
    g.strokeStyle = 'rgba(212,175,55,.75)'; g.lineWidth = 1.5 * escala; rr(g, 0.75, 0.75, w - 1.5, h - 1.5, h / 2); g.stroke();
    if(logo){ g.save(); g.beginPath(); g.arc(pad + ic / 2, h / 2, ic / 2, 0, Math.PI * 2); g.clip(); g.drawImage(logo, pad, pad, ic, ic); g.restore(); }
    g.font = '800 ' + t + 'px Inter, system-ui, sans-serif'; g.fillStyle = '#F1D77A'; g.textBaseline = 'middle';
    g.fillText(nome, pad * 2 + ic, h / 2 + 1);
    return c;
  }

  // ---------- cartão do produto (9:16) ----------
  async function cartao(o){
    try{ await Promise.race([document.fonts.load('700 60px Fraunces'), new Promise(function(r){ setTimeout(r, 1500); })]); }catch(e){}
    var W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    var gl = g.createRadialGradient(W / 2, 700, 40, W / 2, 700, 980);
    gl.addColorStop(0, 'rgba(212,175,55,.26)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);

    var marca = await criarMarca(o.vendedor, 1.5);
    g.drawImage(marca, 70, 250 - marca.height - 30);

    var ix = 90, iy = 300, iw = 900, ih = 960, foto = null;
    if(o.imagemUrl){ try{ foto = await carregarImg(o.imagemUrl); }catch(e){} }
    g.save(); rr(g, ix, iy, iw, ih, 44); g.clip();
    if(foto){ cobrir(g, foto, ix, iy, iw, ih); }
    else { g.fillStyle = '#141414'; g.fillRect(ix, iy, iw, ih); g.font = '220px serif'; g.textAlign = 'center'; g.fillStyle = '#3a3115'; g.fillText('🛍️', ix + iw / 2, iy + ih / 2 + 80); g.textAlign = 'left'; }
    g.restore();
    g.strokeStyle = '#D4AF37'; g.lineWidth = 4; rr(g, ix, iy, iw, ih, 44); g.stroke();

    g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.font = '700 70px Fraunces, Georgia, serif';
    var ls = linhas(g, o.texto || 'Produto', 900, 2), y = 1360;
    ls.forEach(function(l){ g.fillText(l, 90, y); y += 82; });
    g.fillStyle = '#F1D77A'; g.font = '800 96px Inter, system-ui, sans-serif'; g.fillText(fmtPreco(o.preco), 90, y + 50);
    if(o.vendedor){ g.fillStyle = '#b9b39d'; g.font = '600 40px Inter, system-ui, sans-serif'; g.fillText('Vendido por @' + o.vendedor, 90, y + 120); }

    var by = 1700, bw = 900, bh = 120, gr = g.createLinearGradient(90, by, 990, by);
    gr.addColorStop(0, '#F1D77A'); gr.addColorStop(1, '#C9A22E'); g.fillStyle = gr; rr(g, 90, by, bw, bh, 60); g.fill();
    g.fillStyle = '#000'; g.font = '800 48px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('Ver no 3W', W / 2, by + 77);
    g.fillStyle = '#8f8a76'; g.font = '600 32px Inter, system-ui, sans-serif'; g.fillText(location.host, W / 2, by + bh + 52);

    var blob = await new Promise(function(r){ c.toBlob(r, 'image/jpeg', 0.92); });
    if(!blob) throw new Error('canvas');
    return new File([blob], 'produto-3w.jpg', { type:'image/jpeg' });
  }

  // ---------- vídeo com marca (regrava o vídeo com a marca no canto) ----------
  function escolherMime(){
    var L = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4'];
    for(var i = 0; i < L.length; i++){ try{ if(window.MediaRecorder && MediaRecorder.isTypeSupported(L[i])) return L[i]; }catch(e){} }
    return '';
  }
  async function comMarca(blob, o, onProg, S){
    var mime = escolherMime();
    if(!mime) throw new Error('sem mp4');
    var url = URL.createObjectURL(blob), v = document.createElement('video');
    v.src = url; v.playsInline = true; v.preload = 'auto'; v.muted = false; v.volume = 1;
    v.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
    document.body.appendChild(v);
    var limpar = function(){ try{ v.pause(); }catch(e){} v.remove(); URL.revokeObjectURL(url); };
    try{
      await new Promise(function(res, rej){ v.onloadedmetadata = res; v.onerror = function(){ rej(new Error('video')); }; setTimeout(function(){ rej(new Error('tempo')); }, 15000); });
      var vw = v.videoWidth || 720, vh = v.videoHeight || 1280, k = Math.min(1, 1280 / Math.max(vw, vh));
      var cw = Math.round(vw * k / 2) * 2, ch = Math.round(vh * k / 2) * 2;
      var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; var g = cv.getContext('2d');
      var marca = await criarMarca(o.vendedor, Math.max(0.6, cw / 720));
      var mx = Math.round(cw * 0.04), my = Math.round(ch * 0.135);

      var AC = window.AudioContext || window.webkitAudioContext, ac = null, dest = null;
      try{ ac = new AC(); await ac.resume(); var src = ac.createMediaElementSource(v); dest = ac.createMediaStreamDestination(); src.connect(dest); }catch(e){ ac = null; dest = null; }
      var saida = cv.captureStream(30);
      if(dest) dest.stream.getAudioTracks().forEach(function(t){ saida.addTrack(t); });

      var rec = new MediaRecorder(saida, { mimeType:mime, videoBitsPerSecond:2800000, audioBitsPerSecond:96000 }), partes = [];
      rec.ondataavailable = function(e){ if(e.data && e.data.size) partes.push(e.data); };
      var acabou = new Promise(function(res){ rec.onstop = res; });
      var ativo = true;
      S.parar = function(){ ativo = false; try{ if(rec.state !== 'inactive') rec.stop(); }catch(e){} };
      var desenhar = function(){
        if(!ativo) return;
        try{ g.drawImage(v, 0, 0, cw, ch); g.drawImage(marca, mx, my); }catch(e){}
        if(v.duration && onProg) onProg(Math.min(1, v.currentTime / v.duration));
        if(v.requestVideoFrameCallback) v.requestVideoFrameCallback(desenhar); else requestAnimationFrame(desenhar);
      };
      v.onended = function(){ ativo = false; setTimeout(function(){ try{ if(rec.state !== 'inactive') rec.stop(); }catch(e){} }, 150); };
      rec.start(500);
      await v.play();
      desenhar();
      var limite = setTimeout(function(){ try{ if(rec.state !== 'inactive') rec.stop(); }catch(e){} }, ((v.duration || 60) + 15) * 1000);
      await acabou; clearTimeout(limite);
      if(S.cancelado) throw new Error('cancelado');
      var out = new Blob(partes, { type:'video/mp4' });
      if(!out.size) throw new Error('vazio');
      try{ if(ac) ac.close(); }catch(e){}
      return out;
    } finally { limpar(); }
  }

  // ---------- enviar o link por redes e mensagens ----------
  function enviarPara(rede, o){
    var link = o.link, t = legenda(o), enc = encodeURIComponent;
    var movel = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent), ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    var titulo = (o.texto || '3W');
    var U = {
      whatsapp:  'https://wa.me/?text=' + enc(t),
      facebook:  'https://www.facebook.com/sharer/sharer.php?u=' + enc(link) + '&quote=' + enc(titulo),
      messenger: movel ? 'fb-messenger://share/?link=' + enc(link) : 'https://www.facebook.com/sharer/sharer.php?u=' + enc(link),
      linkedin:  'https://www.linkedin.com/sharing/share-offsite/?url=' + enc(link),
      telegram:  'https://t.me/share/url?url=' + enc(link) + '&text=' + enc(titulo),
      x:         'https://x.com/intent/post?text=' + enc(titulo) + '&url=' + enc(link),
      email:     'mailto:?subject=' + enc(titulo + ' — 3W') + '&body=' + enc(t),
      sms:       'sms:' + (ios ? '&' : '?') + 'body=' + enc(t)
    };
    if(rede === 'copiar'){ try{ navigator.clipboard.writeText(link).then(function(){ toast('Link copiado'); estado('Link copiado ✓', 100); }); }catch(e){ estado(link, 0); } return; }
    var u = U[rede]; if(!u) return;
    if(/^(mailto|sms|fb-messenger):/.test(u)) location.href = u; else window.open(u, '_blank', 'noopener');
  }

  // ---------- abrir a folha ----------
  async function abrir(o){
    if(!o || !o.link){ return; }
    var ui = montar(), S = { ctl: new AbortController(), cancelado:false, parar:null, o:o };
    if(ATUAL) fechar();
    ATUAL = S;
    var eVideo = o.tipo === 'video';
    q('rdsIm').style.backgroundImage = o.imagemUrl ? 'url("' + String(o.imagemUrl).replace(/"/g, '%22') + '")' : '';
    q('rdsTitle').textContent = eVideo ? 'Partilha este vídeo' : 'Partilha esta descoberta';
    q('rdsIntro').textContent = eVideo ? 'Leva este momento a alguém que possa gostar.' : 'Passa esta descoberta a alguém — comprar também pode ser social.';
    q('rdsMedia').textContent = eVideo ? 'VÍDEO' : '3W';
    q('rdsTypeLabel').textContent = eVideo ? 'VÍDEO NO 3W' : 'DESCOBERTA NO 3W';
    q('rdsTx').textContent = o.texto || (eVideo ? 'Vídeo' : 'Produto');
    q('rdsTp').textContent = eVideo ? 'Vídeo' : (fmtPreco(o.preco) + ' · Produto');
    q('rdsBy').textContent = o.vendedor ? 'Partilhado por @' + o.vendedor : 'Uma descoberta da comunidade 3W';
    var pri = q('rdsPri'), rap = q('rdsRapido'), vid = q('rdsVid'), lk = q('rdsLink');
    pri.disabled = true; pri.textContent = 'A preparar…'; rap.hidden = true; vid.hidden = !(o.tipo === 'produto' && o.videoUrl);
    estado('', 0);
    ui.sc.hidden = false; ui.sh.hidden = false;
    requestAnimationFrame(function(){ ui.sc.classList.add('on'); ui.sh.classList.add('on'); });

    lk.onclick = function(){ partilharLink(o); };
    q('rdsG').onclick = function(ev){ var b = ev.target.closest && ev.target.closest('.tl'); if(b){ try{ if(navigator.vibrate) navigator.vibrate(8); }catch(e){} enviarPara(b.getAttribute('data-r'), o); } };
    var mb = q('rdsG').querySelector('[data-r="messenger"]'); if(mb) mb.hidden = !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    var feitoMsg = function(r){
      if(r === 'guardado'){ estado('Guardei o ficheiro no telemóvel. Abre o WhatsApp ou o Instagram e escolhe-o na galeria.', 100); }
      else if(r === 'ok'){ estado('', 100); }
    };

    // vídeo do produto (opcional)
    vid.onclick = async function(){
      vid.disabled = true; estado('A descarregar o vídeo do produto…', 5);
      try{
        var b = await baixar(o.videoUrl, function(p){ estado('A descarregar o vídeo do produto… ' + Math.round(p * 100) + '%', p * 100); }, S.ctl.signal);
        var f = new File([b], 'produto-3w.mp4', { type:b.type || 'video/mp4' });
        var r = await partilharFicheiro(f, legenda(o, true), o.texto || '3W'); feitoMsg(r);
      }catch(e){ if(!S.cancelado) estado('Não foi possível preparar o vídeo.', 0); }
      vid.disabled = false;
    };

    try{
      if(o.tipo === 'produto'){
        var key = 'p:' + o.id; var f = CACHE[key];
        if(!f){ estado('A criar o cartão do produto…', 40); f = await cartao(o); CACHE[key] = f; }
        if(S.cancelado) return;
        estado('Está pronto para chegar ao teu Estado ou às Stories.', 100);
        pri.disabled = false; pri.textContent = 'Partilhar no Estado / Stories';
        pri.onclick = async function(){ var r = await partilharFicheiro(f, legenda(o), o.texto || '3W'); feitoMsg(r); };
        return;
      }

      // vídeo
      var chaveO = 'o:' + o.id, original = CACHE[chaveO];
      if(!original){
        estado('A descarregar o vídeo… 0%', 0);
        original = await baixar(o.videoUrl, function(p){ estado('A descarregar o vídeo… ' + Math.round(p * 100) + '%', p * 35); }, S.ctl.signal);
        CACHE[chaveO] = original;
      }
      if(S.cancelado) return;
      var fOrig = new File([original], 'video-3w.mp4', { type: original.type || 'video/mp4' });
      rap.hidden = false;
      rap.onclick = async function(){ var r = await partilharFicheiro(fOrig, legenda(o), o.texto || '3W'); feitoMsg(r); };

      var chaveM = 'm:' + o.id, marcado = CACHE[chaveM];
      if(!marcado){
        estado('A pôr a marca 3W no vídeo… mantém esta janela aberta', 35);
        try{
          marcado = await comMarca(original, o, function(p){ estado('A pôr a marca 3W no vídeo… ' + Math.round(p * 100) + '%', 35 + p * 65); }, S);
          CACHE[chaveM] = marcado;
        }catch(e){
          if(S.cancelado) return;
          // sem marca: partilha o original (o link vai na legenda)
          estado('Não consegui pôr a marca neste aparelho. Podes partilhar o vídeo original.', 100);
          rap.hidden = true; pri.disabled = false; pri.textContent = 'Partilhar o vídeo';
          pri.onclick = rap.onclick; return;
        }
      }
      if(S.cancelado) return;
      var fMarc = new File([marcado], 'video-3w.mp4', { type:'video/mp4' });
      estado('O teu vídeo está pronto para chegar ao teu Estado ou às Stories.', 100);
      pri.disabled = false; pri.textContent = 'Partilhar no Estado / Stories';
      pri.onclick = async function(){ var r = await partilharFicheiro(fMarc, legenda(o), o.texto || '3W'); feitoMsg(r); };
    }catch(e){
      if(S.cancelado) return;
      estado('Não foi possível preparar o ficheiro. Podes partilhar só o link.', 0);
      pri.disabled = false; pri.textContent = 'Partilhar o link'; pri.onclick = function(){ partilharLink(o); };
    }
  }

  window.RDShare = { abrir: abrir, fechar: fechar };
})();
