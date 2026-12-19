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
    '#rds .hint{margin:-2px 0 12px;text-align:center;color:#aaa48f;font-size:11.5px;line-height:1.45}' +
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
    '#rds .g{display:grid;grid-template-columns:repeat(auto-fit,minmax(62px,1fr));gap:14px 5px;margin:0 0 10px}' +
    '#rds .tl{background:transparent;border:0;padding:0;margin:0;width:auto;display:flex;flex-direction:column;align-items:center;gap:6px;color:#d9d4c0;font-size:10.5px;font-weight:600}' +
    '#rds .tl i{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:16px;color:#fff;border:1px solid rgba(255,255,255,.12);box-shadow:0 3px 10px rgba(0,0,0,.18);transition:transform .16s}' +
    '#rds .tl:active i{transform:scale(.94)}' +
    '@media(min-width:700px){#rds{top:50%;bottom:auto;left:50%;right:auto;width:min(520px,calc(100vw - 32px));border:1px solid rgba(212,175,55,.3);border-radius:26px;padding:18px 22px 20px;transform:translate(-50%,calc(-50% + 22px));opacity:0}#rds.on{transform:translate(-50%,-50%);opacity:1}#rds-scrim.on{opacity:1}}' +
    '@media(max-height:680px){#rds{max-height:88vh;max-height:88dvh;padding-top:9px;padding-bottom:calc(12px + env(safe-area-inset-bottom,0px))}#rds .pv{padding:7px;margin-bottom:9px}#rds .pv .im{height:66px;width:52px}#rds .gt{margin-top:10px}#rds .g{gap:8px 4px}}';

  var UI = null, ATUAL = null, CACHE = {};

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
  function logoUrl(){ try{ var u = localStorage.getItem('rd_logo_url'); if(u) return u; }catch(e){} return BASE + 'logo-small.png'; }
  function fmtPreco(n){ try{ return Number(n).toLocaleString('pt-PT') + ' Kz'; }catch(e){ return n + ' Kz'; } }

  function montar(){
    if(UI) return UI;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var sc = document.createElement('div'); sc.id = 'rds-scrim'; sc.hidden = true;
    var sh = document.createElement('div'); sh.id = 'rds'; sh.hidden = true;
    sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
    sh.innerHTML =
      '<div class="grip"></div><div class="head"><div class="brand"><span class="mark">3W</span><div><span class="kicker">PARTILHAR</span><h3 id="rdsTitle">Partilhar</h3></div></div><button class="x" id="rdsClose" aria-label="Fechar">×</button></div>' +
      '<p class="intro" id="rdsIntro">Escolhe uma aplicação ou copia a ligação.</p>' +
      '<div class="pv"><div class="im" id="rdsIm"><span class="media" id="rdsMedia">3W</span></div><div class="copy"><span class="eyebrow" id="rdsTypeLabel">NO 3W</span><b id="rdsTx"></b><span id="rdsTp"></span><small id="rdsBy"></small></div></div>' +
      '<div class="st" id="rdsSt"></div><div class="bar"><i id="rdsBar"></i></div>' +
      '<button class="pri" id="rdsPri" disabled>A preparar a partilha…</button><p class="hint" id="rdsStatusHelp" hidden>No menu do telemóvel, escolhe WhatsApp → O meu estado para publicar no Estado.</p>' +
      '<button class="sec" id="rdsRapido" hidden>Partilhar o vídeo original</button>' +
      '<button class="sec" id="rdsVid" hidden>Partilhar também o vídeo do produto</button>' +
      '<div class="gt">Enviar ligação com</div>' +
      '<div class="g" id="rdsG">' +
        '<button class="tl" data-r="whatsapp"><i style="background:#25D366">WA</i>WhatsApp</button>' +
        '<button class="tl" data-r="facebook"><i style="background:#1877F2;font-size:26px">f</i>Facebook</button>' +
        '<button class="tl" data-r="messenger"><i style="background:linear-gradient(135deg,#00B2FF,#A334FA)">M</i>Messenger</button>' +
        '<button class="tl" data-r="linkedin"><i style="background:#0A66C2">in</i>LinkedIn</button>' +
        '<button class="tl" data-r="telegram"><i style="background:#229ED9">T</i>Telegram</button>' +
        '<button class="tl" data-r="x"><i style="background:#000">X</i>X</button>' +
        '<button class="tl" data-r="email"><i style="background:#5a4a1a">@</i>E-mail</button>' +
        '<button class="tl" data-r="sms"><i style="background:#2f7d4f">SMS</i>Mensagem</button>' +
        '<button class="tl" data-r="copiar"><i style="background:#3a3115">⧉</i>Copiar link</button>' +
      '</div>' +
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
    if(o.tipo === 'video') return (o.texto ? o.texto + '\n\n' : '') + '🎬 Vê no 3W: ' + o.link;
    return (o.texto || 'Vê esta publicação no 3W') + '\n🔗 ' + o.link;
  }

  function dadosPartilhaNativa(o){
    var titulo = o.texto || (o.tipo === 'produto' ? 'Produto no 3W' : o.tipo === 'video' ? 'Vídeo no 3W' : 'Partilha 3W');
    var texto = o.tipo === 'produto'
      ? titulo + (o.preco != null ? ' · ' + fmtPreco(o.preco) : '') + (o.vendedor ? ' · @' + o.vendedor : '')
      : o.tipo === 'video' ? titulo : (o.detalhe ? titulo + ' · ' + o.detalhe : titulo);
    return { title:titulo, text:texto, url:o.link };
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
    var ls = linhas(g, o.texto || 'Uma descoberta no 3W', 900, 2), y = 1360;
    ls.forEach(function(l){ g.fillText(l, 90, y); y += 82; });
    if(o.tipo === 'produto' && Number.isFinite(Number(o.preco))){
      g.fillStyle = '#F1D77A'; g.font = '800 96px Inter, system-ui, sans-serif'; g.fillText(fmtPreco(o.preco), 90, y + 50);
      if(o.vendedor){ g.fillStyle = '#b9b39d'; g.font = '600 40px Inter, system-ui, sans-serif'; g.fillText('Vendido por @' + o.vendedor, 90, y + 120); }
    } else {
      var detalhe = o.vendedor ? '@' + o.vendedor : (o.detalhe || 'Descobre mais no 3W');
      g.fillStyle = '#F1D77A'; g.font = '700 44px Inter, system-ui, sans-serif';
      linhas(g, detalhe, 900, 1).forEach(function(l, i){ g.fillText(l, 90, y + 42 + i * 54); });
    }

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
    // Preferir sempre o seletor nativo (Android/iOS/desktop), como nas aplicações.
    // A chamada acontece imediatamente durante o toque, antes de qualquer preparação assíncrona.
    if(navigator.share){
      try{ await navigator.share(dadosPartilhaNativa(o)); return; }
      catch(err){ if(err && err.name === 'AbortError') return; }
    }
    var ui = montar(), S = { ctl: new AbortController(), cancelado:false, parar:null, o:o };
    if(ATUAL) fechar();
    ATUAL = S;
    var eVideo = o.tipo === 'video', eProduto = o.tipo === 'produto';
    q('rdsIm').style.backgroundImage = o.imagemUrl ? 'url("' + String(o.imagemUrl).replace(/"/g, '%22') + '")' : '';
    q('rdsTitle').textContent = eVideo ? 'Partilhar vídeo' : eProduto ? 'Partilhar produto' : 'Partilhar publicação';
    q('rdsIntro').textContent = 'Escolhe uma aplicação, copia a ligação ou prepara um cartão para o Estado.';
    q('rdsMedia').textContent = eVideo ? 'VÍDEO' : eProduto ? 'PRODUTO' : '3W';
    q('rdsTypeLabel').textContent = eVideo ? 'VÍDEO NO 3W' : eProduto ? 'PRODUTO NO 3W' : 'PUBLICAÇÃO NO 3W';
    q('rdsTx').textContent = o.texto || (eVideo ? 'Vídeo' : eProduto ? 'Produto' : 'Publicação 3W');
    q('rdsTp').textContent = eVideo ? 'Vídeo' : eProduto ? (fmtPreco(o.preco) + ' · Produto') : (o.detalhe || 'Ligação do 3W');
    q('rdsBy').textContent = o.vendedor ? 'Partilhado por @' + o.vendedor : 'Uma publicação da comunidade 3W';
    var pri = q('rdsPri'), rap = q('rdsRapido'), vid = q('rdsVid'), lk = q('rdsLink');
    var statusHelp = q('rdsStatusHelp');
    pri.disabled = true; pri.textContent = 'A preparar…'; rap.hidden = true; vid.hidden = !(eProduto && o.videoUrl); statusHelp.hidden = true;
    estado('', 0);
    ui.sc.hidden = false; ui.sh.hidden = false;
    requestAnimationFrame(function(){ ui.sc.classList.add('on'); ui.sh.classList.add('on'); });

    lk.onclick = function(){ partilharLink(o); };
    q('rdsG').onclick = function(ev){ var b = ev.target.closest && ev.target.closest('.tl'); if(b) enviarPara(b.getAttribute('data-r'), o); };
    var mb = q('rdsG').querySelector('[data-r="messenger"]'); if(mb) mb.hidden = !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    var feitoMsg = function(r){
      if(r === 'guardado'){ estado('Ficheiro guardado. Abre WhatsApp → Atualizações → O meu estado e escolhe-o na galeria.', 100); }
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
      if(eProduto){
        var key = 'p:' + o.id; var f = CACHE[key];
        if(!f){ estado('A criar o cartão do produto…', 40); f = await cartao(o); CACHE[key] = f; }
        if(S.cancelado) return;
        estado('Cartão pronto a partilhar no teu Estado.', 100);
        statusHelp.hidden = false; pri.disabled = false; pri.textContent = 'Estado do WhatsApp / Stories';
        pri.onclick = async function(){ var r = await partilharFicheiro(f, legenda(o), o.texto || '3W'); feitoMsg(r); };
        return;
      }

      if(!eVideo || !o.videoUrl){
        var keyLink = 'l:' + (o.tipo || 'link') + ':' + (o.id || o.link), fLink = CACHE[keyLink];
        if(!fLink){ estado('A criar um cartão vertical…', 40); fLink = await cartao(o); CACHE[keyLink] = fLink; }
        if(S.cancelado) return;
        estado('Cartão pronto a partilhar no teu Estado.', 100);
        statusHelp.hidden = false; pri.disabled = false; pri.textContent = 'Estado do WhatsApp / Stories';
        pri.onclick = async function(){ var r = await partilharFicheiro(fLink, legenda(o), o.texto || '3W'); feitoMsg(r); };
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
      estado('O teu vídeo está pronto para partilhar no teu Estado.', 100);
      statusHelp.hidden = false; pri.disabled = false; pri.textContent = 'Estado do WhatsApp / Stories';
      pri.onclick = async function(){ var r = await partilharFicheiro(fMarc, legenda(o), o.texto || '3W'); feitoMsg(r); };
    }catch(e){
      if(S.cancelado) return;
      estado('Não foi possível preparar o ficheiro. Podes partilhar só o link.', 0);
      pri.disabled = false; pri.textContent = 'Partilhar o link'; pri.onclick = function(){ partilharLink(o); };
    }
  }

  window.RDShare = { abrir: abrir, fechar: fechar };
})();
