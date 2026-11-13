/* gravador.js — câmara ao estilo TikTok, partilhada por "Criar vídeo" e pelo Status.
   • Regulador de zoom (barra + botões − / +), zoom com dois dedos e com a roda do rato.
     Usa o zoom verdadeiro da câmara quando o telemóvel deixa; senão faz zoom digital, que também fica gravado.
   • A gravação passa por uma tela vertical 9:16: o vídeo sai sempre na vertical, com o enquadramento e o zoom que vês.
   • Melhor qualidade (até 1080×1920 nos vídeos curtos, som a 128 kbps), o ecrã não se apaga enquanto gravas,
     podes virar a câmara a meio da gravação (dois toques no ecrã) e os vídeos WebM saem com a duração certa.
   Uso:
     Gravador.abrir({ modos:[{s:15,l:'15 s'},{foto:true,l:'Foto'}], modo:60, limiteMB:50,
                      onVideo(v){ v.blob, v.tipo, v.ext, v.dur }, onFoto(f){ f.blob }, onGaleria(), onFechar(), onErro(titulo, texto, podeTentar) })
     Gravador.fechar(true)   // fecha sem perguntar
     Gravador.ocupado()      // true enquanto há uma gravação começada */
(function(){
  'use strict';

  var CSS = [
    '.gv{ position:fixed; inset:0; background:#000; color:#fff; font-family:"Inter",system-ui,sans-serif; overflow:hidden; overscroll-behavior:none; touch-action:none; user-select:none; -webkit-user-select:none; }',
    '.gv *{ box-sizing:border-box; -webkit-tap-highlight-color:transparent; }',
    ':where(.gv) button{ font:inherit; color:inherit; background:none; border:0; padding:0; margin:0; cursor:pointer; }',
    '.gv [hidden]{ display:none !important; } .gv svg{ display:block; }',
    '.gv-stage{ position:absolute; inset:0; overflow:hidden; background:#111; }',
    '@media (min-width:700px){ .gv-stage{ left:50%; width:min(100%,430px); transform:translateX(-50%); } }',
    '.gv-stage video{ position:absolute; inset:0; width:100%; height:100%; object-fit:cover; transform-origin:50% 50%; transition:transform .06s linear; }',
    '.gv-touch{ position:absolute; inset:0; touch-action:none; }',
    '.gv-grid{ position:absolute; inset:0; pointer-events:none; background:',
    '  linear-gradient(to right, transparent calc(33.33% - .5px), rgba(255,255,255,.35) calc(33.33% - .5px), rgba(255,255,255,.35) calc(33.33% + .5px), transparent calc(33.33% + .5px), transparent calc(66.66% - .5px), rgba(255,255,255,.35) calc(66.66% - .5px), rgba(255,255,255,.35) calc(66.66% + .5px), transparent calc(66.66% + .5px)),',
    '  linear-gradient(to bottom, transparent calc(33.33% - .5px), rgba(255,255,255,.35) calc(33.33% - .5px), rgba(255,255,255,.35) calc(33.33% + .5px), transparent calc(33.33% + .5px), transparent calc(66.66% - .5px), rgba(255,255,255,.35) calc(66.66% - .5px), rgba(255,255,255,.35) calc(66.66% + .5px), transparent calc(66.66% + .5px)); }',
    '.gv-shadeT{ position:absolute; left:0; right:0; top:0; height:150px; background:linear-gradient(to bottom, rgba(0,0,0,.55), transparent); pointer-events:none; }',
    '.gv-shadeB{ position:absolute; left:0; right:0; bottom:0; height:320px; background:linear-gradient(to top, rgba(0,0,0,.75), transparent); pointer-events:none; }',
    '.gv-fx{ position:absolute; inset:0; background:#fff; opacity:0; pointer-events:none; transition:opacity .25s; }',
    '.gv-fx.on{ opacity:.85; transition:none; }',
    '.gv-seg{ position:absolute; left:10px; right:10px; top:calc(10px + env(safe-area-inset-top,0px)); height:4px; border-radius:2px; background:rgba(255,255,255,.35); overflow:hidden; pointer-events:none; }',
    '.gv-seg i{ position:absolute; left:0; top:0; bottom:0; width:0; background:#fe2c55; }',
    '.gv-seg b{ position:absolute; top:0; bottom:0; width:2px; background:#fff; }',
    '.gv-top{ position:absolute; left:0; right:0; top:calc(22px + env(safe-area-inset-top,0px)); display:flex; align-items:center; justify-content:space-between; padding:0 12px; pointer-events:none; }',
    '.gv-top > *{ pointer-events:auto; }',
    '.gv-x{ width:42px; height:42px; display:grid; place-items:center; filter:drop-shadow(0 1px 3px rgba(0,0,0,.6)); }',
    '.gv-pill{ padding:9px 16px; border-radius:999px; background:rgba(0,0,0,.4); -webkit-backdrop-filter:blur(6px); backdrop-filter:blur(6px); font-size:14px; font-weight:700; letter-spacing:.2px; display:flex; align-items:center; gap:7px; }',
    '.gv-pill.rec{ background:rgba(254,44,85,.9); }',
    '.gv-pill.rec::before{ content:""; width:8px; height:8px; border-radius:50%; background:#fff; animation:gvPulse 1s infinite; }',
    '@keyframes gvPulse{ 50%{ opacity:.25; } }',
    '.gv-tools{ position:absolute; right:10px; top:calc(80px + env(safe-area-inset-top,0px)); display:flex; flex-direction:column; gap:20px; align-items:center; transition:opacity .2s; }',
    '.gv-tool{ display:flex; flex-direction:column; align-items:center; gap:4px; font-size:11.5px; font-weight:600; text-shadow:0 1px 3px rgba(0,0,0,.8); width:56px; }',
    '.gv-tool svg{ filter:drop-shadow(0 1px 3px rgba(0,0,0,.7)); }',
    '.gv-tool.on{ color:#F1D77A; }',
    '.gv-tool .gv-ic{ position:relative; display:grid; place-items:center; width:30px; height:30px; }',
    '.gv-tool .gv-tv{ position:absolute; font-size:11px; font-weight:800; margin-top:6px; }',
    '.gv-hint{ position:absolute; left:20px; right:20px; bottom:calc(232px + env(safe-area-inset-bottom,0px)); text-align:center; font-size:12.5px; line-height:1.45; color:rgba(255,255,255,.85); text-shadow:0 1px 3px rgba(0,0,0,.8); pointer-events:none; }',
    '.gv-bottom{ position:absolute; left:0; right:0; bottom:0; padding-bottom:calc(10px + env(safe-area-inset-bottom,0px)); }',
    /* regulador de zoom */
    '.gv-zoom{ display:flex; align-items:center; justify-content:center; gap:8px; margin:0 auto 6px; width:min(340px, calc(100% - 40px)); height:52px; }',
    '.gv-zb{ width:36px; height:36px; border-radius:50%; background:rgba(0,0,0,.4); -webkit-backdrop-filter:blur(6px); backdrop-filter:blur(6px); display:grid; place-items:center; font-size:22px; font-weight:700; line-height:1; flex:0 0 auto; }',
    '.gv-zb:active{ background:rgba(255,255,255,.25); }',
    '.gv-zr{ flex:1; min-width:0; display:flex; align-items:center; gap:10px; height:40px; padding:0 14px 0 6px; border-radius:999px; background:rgba(0,0,0,.4); -webkit-backdrop-filter:blur(6px); backdrop-filter:blur(6px); }',
    '.gv-zv{ min-width:50px; height:30px; border-radius:999px; display:grid; place-items:center; font-size:13px; font-weight:800; background:rgba(255,255,255,.14); }',
    '.gv-zv.on{ background:#F1D77A; color:#000; }',
    '.gv-zr input{ -webkit-appearance:none; appearance:none; flex:1; min-width:0; height:28px; background:transparent; margin:0; touch-action:pan-x; }',
    '.gv-zr input::-webkit-slider-runnable-track{ height:4px; border-radius:2px; background:linear-gradient(to right,#F1D77A var(--p,0%),rgba(255,255,255,.35) var(--p,0%)); }',
    '.gv-zr input::-moz-range-track{ height:4px; border-radius:2px; background:linear-gradient(to right,#F1D77A var(--p,0%),rgba(255,255,255,.35) var(--p,0%)); }',
    '.gv-zr input::-webkit-slider-thumb{ -webkit-appearance:none; width:22px; height:22px; margin-top:-9px; border-radius:50%; background:#fff; box-shadow:0 1px 6px rgba(0,0,0,.5); }',
    '.gv-zr input::-moz-range-thumb{ width:22px; height:22px; border:0; border-radius:50%; background:#fff; box-shadow:0 1px 6px rgba(0,0,0,.5); }',
    /* botão de gravar */
    '.gv-recrow{ display:flex; align-items:center; justify-content:center; height:112px; position:relative; }',
    '.gv-side{ position:absolute; top:50%; transform:translateY(-50%); width:90px; display:flex; flex-direction:column; align-items:center; gap:5px; font-size:12px; font-weight:700; text-shadow:0 1px 3px rgba(0,0,0,.8); }',
    '.gv-side.l{ left:calc(50% - 150px); } .gv-side.r{ left:calc(50% + 60px); }',
    '.gv-upl{ width:38px; height:38px; border-radius:9px; border:2px solid #fff; background:rgba(255,255,255,.15); display:grid; place-items:center; }',
    '.gv-ok{ width:50px; height:50px; border-radius:50%; background:#fe2c55; display:grid; place-items:center; box-shadow:0 2px 10px rgba(254,44,85,.5); }',
    '.gv-rst{ width:44px; height:44px; border-radius:50%; background:rgba(255,255,255,.22); -webkit-backdrop-filter:blur(6px); backdrop-filter:blur(6px); display:grid; place-items:center; }',
    '.gv-rec{ position:relative; width:86px; height:86px; border-radius:50%; border:5px solid rgba(255,255,255,.95) !important; display:grid; place-items:center; transition:transform .15s; }',
    '.gv-rec i{ display:block; width:62px; height:62px; border-radius:50%; background:#fe2c55; transition:all .18s; }',
    '.gv-rec.go{ transform:scale(1.12); border-color:rgba(254,44,85,.55) !important; }',
    '.gv-rec.go i{ width:34px; height:34px; border-radius:9px; }',
    '.gv-rec.foto i{ background:#fff; }',
    '.gv-rec.foto:active i{ transform:scale(.9); }',
    '.gv-modes{ display:flex; justify-content:center; gap:22px; height:42px; align-items:center; font-size:14.5px; font-weight:700; }',
    '.gv-modes button{ color:rgba(255,255,255,.68); position:relative; padding:8px 2px; text-shadow:0 1px 3px rgba(0,0,0,.7); }',
    '.gv-modes button.on{ color:#fff; }',
    '.gv-modes button.on::after{ content:""; position:absolute; left:50%; bottom:-2px; width:5px; height:5px; margin-left:-2.5px; border-radius:50%; background:#fff; }',
    '.gv-modes.lock button{ opacity:.35; pointer-events:none; } .gv-modes.lock button.on{ opacity:1; }',
    '.gv-count{ position:absolute; inset:0; display:grid; place-items:center; font-size:140px; font-weight:800; text-shadow:0 4px 24px rgba(0,0,0,.6); background:rgba(0,0,0,.25); }',
    '.gv-toast{ position:absolute; left:50%; top:calc(76px + env(safe-area-inset-top,0px)); transform:translateX(-50%) translateY(-8px); background:rgba(20,20,20,.92); border:1px solid rgba(212,175,55,.35); color:#fff; padding:10px 16px; border-radius:12px; font-size:14px; font-weight:600; opacity:0; pointer-events:none; transition:.2s; max-width:84vw; text-align:center; }',
    '.gv-toast.on{ opacity:1; transform:translateX(-50%); }'
  ].join('\n');

  var IC = {
    x:'<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M5 5l14 14M19 5 5 19"/></svg>',
    flip:'<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7"/><path d="M20 4v4.7h-4.7"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.3"/><path d="M4 20v-4.7h4.7"/></svg>',
    torch:'<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
    timer:'<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2h5"/></svg>',
    grid:'<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/></svg>',
    rst:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    upl:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-8 8"/></svg>',
    ok:'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7"/></svg>'
  };

  var HTML =
    '<div class="gv-stage"><video id="gvPv" autoplay muted playsinline></video><div class="gv-grid" id="gvGrid" hidden></div><div class="gv-touch" id="gvTouch"></div></div>' +
    '<div class="gv-shadeT"></div><div class="gv-shadeB"></div><div class="gv-fx" id="gvFx"></div>' +
    '<div class="gv-seg" id="gvSeg"><i id="gvSegFill"></i></div>' +
    '<div class="gv-top"><button class="gv-x" id="gvX" aria-label="Fechar">' + IC.x + '</button><div class="gv-pill" id="gvPill"></div><div style="width:42px"></div></div>' +
    '<div class="gv-tools" id="gvTools">' +
      '<button class="gv-tool" id="gvFlip"><span class="gv-ic">' + IC.flip + '</span>Virar</button>' +
      '<button class="gv-tool" id="gvTorch" hidden><span class="gv-ic">' + IC.torch + '</span>Flash</button>' +
      '<button class="gv-tool" id="gvTimer"><span class="gv-ic">' + IC.timer + '<span class="gv-tv" id="gvTv"></span></span>Tempo</button>' +
      '<button class="gv-tool" id="gvGridB"><span class="gv-ic">' + IC.grid + '</span>Grelha</button>' +
    '</div>' +
    '<div class="gv-hint" id="gvHint"></div>' +
    '<div class="gv-bottom">' +
      '<div class="gv-zoom" id="gvZoom" hidden>' +
        '<button class="gv-zb" id="gvZm" aria-label="Menos zoom">−</button>' +
        '<div class="gv-zr"><button class="gv-zv" id="gvZv" aria-label="Repor zoom">1.0×</button><input type="range" id="gvZr" min="1" max="3" step="0.01" value="1" aria-label="Regulador de zoom"></div>' +
        '<button class="gv-zb" id="gvZp" aria-label="Mais zoom">+</button>' +
      '</div>' +
      '<div class="gv-recrow">' +
        '<div class="gv-side l" id="gvSideL" hidden><button class="gv-rst" id="gvRst" aria-label="Recomeçar">' + IC.rst + '</button>Recomeçar</div>' +
        '<button class="gv-rec" id="gvRec" aria-label="Gravar"><i></i></button>' +
        '<div class="gv-side r" id="gvSideR1" hidden><button class="gv-upl" id="gvUpl" aria-label="Carregar">' + IC.upl + '</button>Carregar</div>' +
        '<div class="gv-side r" id="gvSideR2" hidden><button class="gv-ok" id="gvOk" aria-label="Concluir">' + IC.ok + '</button>Concluir</div>' +
      '</div>' +
      '<div class="gv-modes" id="gvModes"></div>' +
    '</div>' +
    '<div class="gv-count" id="gvCount" hidden>3</div>' +
    '<div class="gv-toast" id="gvToast" role="status"></div>';

  var MIMES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  var S = null;   // sessão aberta

  function q(id){ return document.getElementById(id); }
  function fmtT(s){ s = Math.max(0, Math.floor(s)); return Math.floor(s/60) + ':' + String(s%60).padStart(2,'0'); }
  function txtModo(m){ if(m.foto) return 'Foto'; var s = m.s; return s < 60 ? 'Até ' + s + ' segundos' : s === 60 ? 'Até 60 segundos' : 'Até ' + Math.round(s/60) + ' minutos'; }
  function podeTela(){ try{ return !!(window.HTMLCanvasElement && HTMLCanvasElement.prototype.captureStream); }catch(e){ return false; } }
  function toast(m){ var t = q('gvToast'); if(!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(function(){ t.classList.remove('on'); }, 2400); }
  function escolherMime(){ return MIMES.filter(function(t){ try{ return MediaRecorder.isTypeSupported(t); }catch(e){ return false; } })[0] || ''; }

  // recorte vertical 9:16 do centro do vídeo, com zoom digital
  function recorte(sw, sh, z){
    var a = 9/16, cw, ch;
    if(sw/sh > a){ ch = sh; cw = sh * a; } else { cw = sw; ch = sw / a; }
    cw /= z; ch /= z;
    return { x:(sw - cw)/2, y:(sh - ch)/2, w:cw, h:ch };
  }
  function zoomDigital(){ return S && !S.hw ? S.zoom : 1; }

  /* ------------------------------ abrir / fechar ------------------------------ */
  function abrir(op){
    if(S) fechar(true);
    op = op || {};
    var modos = (op.modos && op.modos.length) ? op.modos : [{ s:15, l:'15 s' }, { s:60, l:'60 s' }, { s:180, l:'3 min' }, { s:600, l:'10 min' }];
    var m = modos.filter(function(x){ return op.modo === 'foto' ? x.foto : (!x.foto && x.s === op.modo); })[0] || modos.filter(function(x){ return !x.foto; })[0] || modos[0];
    S = { op:op, modos:modos, modo:m, facing:op.facing || 'user', zoom:1, zMin:1, zMax:1, hw:null, caps:{}, rec:null, chunks:[], bytes:0,
          elapsed:0, t0:0, marcas:[], iniciado:false, contagem:false, tempoCont:0, torch:false, tela:podeTela(), limiteMB:op.limiteMB || 50 };
    montar(); desenharModos(); atualizarUI(); manterEcra(true);
    ligarCamera();
  }

  function fechar(silencioso){
    var s = S; if(!s) return true;
    if(!silencioso && s.iniciado && !confirm('Sair e perder a gravação?')) return false;
    clearInterval(s.tick);
    if(s.rec){ s.rec.onstop = null; s.rec.ondataavailable = null; try{ if(s.rec.state !== 'inactive') s.rec.stop(); }catch(e){} }
    pararTela(s);
    if(s.stream) s.stream.getTracks().forEach(function(t){ t.stop(); });
    if(s.wl){ try{ s.wl.release(); }catch(e){} }
    if(s.root && s.root.parentNode) s.root.parentNode.removeChild(s.root);
    S = null;
    if(!silencioso && s.op.onFechar) s.op.onFechar();
    return true;
  }

  function erro(titulo, texto, retry){ var cb = S && S.op.onErro; fechar(true); if(cb) cb(titulo, texto, retry); else alert(texto); }

  function montar(){
    if(!q('gvCss')){ var st = document.createElement('style'); st.id = 'gvCss'; st.textContent = CSS; document.head.appendChild(st); }
    var r = document.createElement('div'); r.className = 'gv'; r.id = 'gvRoot'; r.style.zIndex = String(S.op.zIndex || 80);
    r.innerHTML = HTML; document.body.appendChild(r); S.root = r;
    q('gvX').onclick = function(){ fechar(false); };
    q('gvFlip').onclick = virar;
    q('gvTorch').onclick = alternarFlash;
    q('gvTimer').onclick = alternarTemporizador;
    q('gvGridB').onclick = function(){ var g = q('gvGrid'); g.hidden = !g.hidden; q('gvGridB').classList.toggle('on', !g.hidden); };
    q('gvRec').onclick = carregarBotao;
    q('gvOk').onclick = concluirGravacao;
    q('gvRst').onclick = recomecar;
    q('gvUpl').onclick = function(){ if(S && S.op.onGaleria) S.op.onGaleria(); };
    q('gvZr').oninput = function(){ definirZoom(Number(this.value)); };
    q('gvZm').onclick = function(){ definirZoom(S.zoom / 1.25); };
    q('gvZp').onclick = function(){ definirZoom(S.zoom * 1.25); };
    q('gvZv').onclick = function(){ // 1× → 2× → máximo → 1×
      var base = Math.max(S.zMin, 1), z = S.zoom;
      definirZoom(z < base + 0.05 ? Math.min(2, S.zMax) : (z < Math.min(2, S.zMax) + 0.05 && S.zMax > 2.05) ? S.zMax : base);
    };
    ligarToques();
  }

  /* ------------------------------ câmara ------------------------------ */
  // O modo 16:9 de 1080p de muitos telemóveis é recortado/estabilizado e parece "ampliado".
  // Pedimos o 4:3 (sensor inteiro, campo de visão largo como no Instagram); o enquadramento 9:16 é feito por nós.
  function restricoesVideo(forma){
    var c = { facingMode:{ ideal:S.facing }, frameRate:{ ideal:30 }, resizeMode:{ ideal:'none' } };
    if(forma === 'h43'){ c.width = { ideal:1440 }; c.height = { ideal:1080 }; }
    else if(forma === 'v169'){ c.width = { ideal:1080 }; c.height = { ideal:1920 }; }
    else { c.width = { ideal:1080 }; c.height = { ideal:1440 }; }   // 3:4 na vertical
    return c;
  }
  function razaoFaixa(t){ try{ var x = t.getSettings(); return x.width && x.height ? Math.max(x.width, x.height) / Math.min(x.width, x.height) : 0; }catch(e){ return 0; } }
  // se o aparelho devolveu 16:9 mesmo assim, tenta o 4:3 com a orientação trocada
  async function melhorVideo(stream){
    var vt = stream.getVideoTracks()[0], r = vt ? razaoFaixa(vt) : 0;
    if(!r || r < 1.5) return stream;
    try{
      var nv = await navigator.mediaDevices.getUserMedia({ video:restricoesVideo('h43') });
      var t = nv.getVideoTracks()[0];
      if(t && razaoFaixa(t) && razaoFaixa(t) < 1.5){ stream.removeTrack(vt); vt.stop(); stream.addTrack(t); }
      else nv.getTracks().forEach(function(x){ x.stop(); });
    }catch(e){}
    return stream;
  }

  async function ligarCamera(){
    var s = S;
    var temFoto = s.modos.some(function(m){ return m.foto; });
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || (!window.MediaRecorder && !temFoto)){
      erro('Criar vídeo', 'Este navegador não deixa gravar dentro da página. Usa a câmara do telemóvel ou escolhe da galeria.', false); return;
    }
    var st;
    try{
      st = await navigator.mediaDevices.getUserMedia({ video:restricoesVideo(), audio:{ echoCancellation:true, noiseSuppression:true, autoGainControl:true } });
      st = await melhorVideo(st);
    }catch(e){
      if(s !== S) return;
      var n = (e && e.name) || '';
      erro('Precisamos da câmara',
        n === 'NotAllowedError' || n === 'SecurityError' ? 'Permite o acesso à câmara e ao microfone nas definições do navegador para gravares aqui.' :
        n === 'NotFoundError' ? 'Não encontrámos câmara ou microfone neste dispositivo.' : 'Não foi possível abrir a câmara.', true);
      return;
    }
    if(s !== S){ st.getTracks().forEach(function(t){ t.stop(); }); return; }   // fechou entretanto
    S.stream = st;
    ligarVideo();
  }

  function ligarVideo(){
    var pv = q('gvPv'); if(!pv || !S.stream) return;
    pv.srcObject = S.stream;
    var vt = S.stream.getVideoTracks()[0], caps = {};
    try{ caps = (vt && vt.getCapabilities) ? vt.getCapabilities() : {}; }catch(e){}
    S.caps = caps;
    S.hw = (caps.zoom && caps.zoom.max > caps.zoom.min) ? caps.zoom : null;
    if(S.hw){
      S.zMin = S.hw.min; S.zMax = Math.min(S.hw.max, 10);
      var cur = S.hw.min; try{ cur = (vt.getSettings().zoom) || S.hw.min; }catch(e){}
      S.zoom = Math.max(S.zMin, Math.min(S.zMax, Math.max(1, cur)));
    } else if(S.tela){ S.zMin = 1; S.zMax = 3; S.zoom = 1; }   // zoom digital — também fica gravado
    else { S.zMin = S.zMax = S.zoom = 1; }
    S.torch = false; q('gvTorch').hidden = !caps.torch; q('gvTorch').classList.remove('on');
    if(S.hw) aplicarHw();
    transformar(); zoomUI(); atualizarUI();
    if(/camdebug/.test(location.search)){ try{ var d = vt.getSettings(); toast('Câmara: ' + d.width + '×' + d.height + (d.zoom ? ' · zoom ' + d.zoom : '') + (S.hw ? ' · zoom real ' + S.hw.min + '–' + S.hw.max : '')); }catch(e){} }
    pv.play().catch(function(){});
    if(S.desenhando){ reiniciarLoop(); }
  }

  async function virar(){
    if(!S || S.contagem || S.virando) return;
    if(S.iniciado && !S.tela){ toast('Vira a câmara antes de começares a gravar'); return; }
    var s = S, antes = S.facing;
    S.facing = antes === 'user' ? 'environment' : 'user';
    if(!S.stream){ ligarCamera(); return; }
    S.virando = true;
    try{
      // só troca a imagem: o microfone continua ligado (dá para virar a meio da gravação)
      S.stream.getVideoTracks().forEach(function(t){ t.stop(); s.stream.removeTrack(t); });
      var nv;
      try{ nv = await navigator.mediaDevices.getUserMedia({ video:restricoesVideo() }); }
      catch(e){ s.facing = antes; nv = await navigator.mediaDevices.getUserMedia({ video:restricoesVideo() }); toast('Este aparelho só tem uma câmara disponível'); }
      nv = await melhorVideo(nv);
      if(s !== S){ nv.getTracks().forEach(function(t){ t.stop(); }); return; }
      nv.getVideoTracks().forEach(function(t){ s.stream.addTrack(t); });
      ligarVideo();
    }catch(e){ if(s === S) toast('Não foi possível virar a câmara'); }
    finally{ s.virando = false; }
  }

  function transformar(){
    var pv = q('gvPv'); if(!pv) return;
    pv.style.transform = (S.facing === 'user' ? 'scaleX(-1) ' : '') + 'scale(' + zoomDigital() + ')';
  }

  // flash e zoom verdadeiros têm de ir juntos (cada pedido substitui o anterior)
  function aplicarHw(){
    if(!S) return;
    if(S.hwOcupado){ S.hwPend = true; return; }
    var vt = S.stream && S.stream.getVideoTracks()[0]; if(!vt) return;
    var c = {}; if(S.hw) c.zoom = S.zoom; if(S.caps.torch) c.torch = S.torch;
    if(!Object.keys(c).length) return;
    var s = S; s.hwOcupado = true; s.hwPend = false;
    vt.applyConstraints({ advanced:[c] }).catch(function(){ if(c.torch){ s.torch = false; var b = q('gvTorch'); if(b) b.classList.remove('on'); toast('Este flash não está disponível'); } })
      .then(function(){ s.hwOcupado = false; if(s === S && s.hwPend) aplicarHw(); });
  }

  function definirZoom(z){
    if(!S || !(S.zMax > S.zMin) || !isFinite(z)) return;
    S.zoom = Math.max(S.zMin, Math.min(S.zMax, z));
    if(S.hw) aplicarHw(); else transformar();
    zoomUI();
  }
  function zoomUI(){
    var ok = S.zMax > S.zMin; q('gvZoom').hidden = !ok; if(!ok) return;
    var r = q('gvZr'); r.min = S.zMin; r.max = S.zMax; r.step = 0.01; r.value = S.zoom;
    r.style.setProperty('--p', ((S.zoom - S.zMin) / (S.zMax - S.zMin) * 100).toFixed(1) + '%');
    var v = q('gvZv'); v.textContent = (Math.round(S.zoom * 10) / 10).toFixed(1) + '×'; v.classList.toggle('on', S.zoom > Math.max(S.zMin, 1) + 0.05);
  }

  function alternarFlash(){ if(!S) return; S.torch = !S.torch; q('gvTorch').classList.toggle('on', S.torch); aplicarHw(); }
  function alternarTemporizador(){
    S.tempoCont = S.tempoCont === 0 ? 3 : S.tempoCont === 3 ? 10 : 0;
    q('gvTv').textContent = S.tempoCont ? S.tempoCont : ''; q('gvTimer').classList.toggle('on', !!S.tempoCont);
    toast(S.tempoCont ? 'Contagem de ' + S.tempoCont + ' s antes de ' + (S.modo.foto ? 'tirar a foto' : 'gravar') : 'Sem contagem');
  }

  // dois dedos = zoom · dois toques = virar a câmara · roda do rato = zoom
  function ligarToques(){
    var el = q('gvTouch'), pts = {}, d0 = 0, z0 = 1, ult = 0, mexeu = false, x0 = 0, y0 = 0;
    function n(){ return Object.keys(pts).length; }
    function dist(){ var k = Object.keys(pts); if(k.length < 2) return 0; var a = pts[k[0]], b = pts[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y); }
    el.addEventListener('pointerdown', function(e){
      pts[e.pointerId] = { x:e.clientX, y:e.clientY }; try{ el.setPointerCapture(e.pointerId); }catch(_){}
      if(n() === 1){ mexeu = false; x0 = e.clientX; y0 = e.clientY; }
      if(n() === 2){ d0 = dist(); z0 = S.zoom; mexeu = true; }
    });
    el.addEventListener('pointermove', function(e){
      if(!pts[e.pointerId]) return; pts[e.pointerId] = { x:e.clientX, y:e.clientY };
      if(Math.hypot(e.clientX - x0, e.clientY - y0) > 12) mexeu = true;
      if(d0 > 10 && n() >= 2) definirZoom(z0 * dist() / d0);
    });
    function fim(e){
      var eram = n(); delete pts[e.pointerId]; if(n() < 2) d0 = 0;
      if(e.type === 'pointerup' && eram === 1 && !mexeu){ var t = Date.now(); if(t - ult < 300){ ult = 0; virar(); } else ult = t; }
    }
    el.addEventListener('pointerup', fim); el.addEventListener('pointercancel', fim);
    el.addEventListener('wheel', function(e){ e.preventDefault(); if(!S) return; var dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1); definirZoom(S.zoom * Math.exp(-dy * 0.0015)); }, { passive:false });
  }

  /* ------------------------------ interface ------------------------------ */
  function desenharModos(){
    var c = q('gvModes'); c.innerHTML = '';
    S.modos.forEach(function(m){
      var b = document.createElement('button'); b.textContent = m.l; if(m === S.modo) b.className = 'on';
      b.onclick = function(){ if(S.iniciado || S.contagem) return; S.modo = m; desenharModos(); atualizarUI(); };
      c.appendChild(b);
    });
  }

  function atualizarUI(){
    if(!S || !S.root) return;
    var grav = !!(S.rec && S.rec.state === 'recording'), tem = S.iniciado, foto = !!S.modo.foto;
    var rb = q('gvRec'); rb.classList.toggle('go', grav); rb.classList.toggle('foto', foto);
    rb.setAttribute('aria-label', foto ? 'Tirar foto' : grav ? 'Pausar' : tem ? 'Continuar a gravar' : 'Gravar');
    q('gvSideL').hidden = !tem || grav; q('gvSideR1').hidden = tem || !S.op.onGaleria; q('gvSideR2').hidden = !tem || grav;
    q('gvModes').classList.toggle('lock', tem); q('gvHint').hidden = tem;
    q('gvHint').innerHTML = foto ? 'Toca no botão branco para tirar a foto<br>Afasta dois dedos ou usa a barra para fazer zoom'
                                 : 'Toca no botão vermelho para gravar · toca outra vez para pausar<br>Afasta dois dedos ou usa a barra para fazer zoom · dois toques para virar';
    q('gvTools').style.opacity = grav ? 0 : 1; q('gvTools').style.pointerEvents = grav ? 'none' : '';
    q('gvSeg').hidden = foto;
    var p = q('gvPill'); p.classList.toggle('rec', grav);
    p.textContent = tem ? fmtT(S.elapsed) + ' / ' + fmtT(S.modo.s) : txtModo(S.modo);
    q('gvSegFill').style.width = foto ? '0%' : Math.min(100, S.elapsed / S.modo.s * 100) + '%';
    var seg = q('gvSeg'); Array.prototype.slice.call(seg.querySelectorAll('b')).forEach(function(b){ b.remove(); });
    S.marcas.forEach(function(m){ var b = document.createElement('b'); b.style.left = Math.min(99.5, m / S.modo.s * 100) + '%'; seg.appendChild(b); });
  }

  function fazerContagem(n){
    return new Promise(function(res){
      S.contagem = true; var c = q('gvCount'), s = S; c.hidden = false; var k = n;
      var passo = function(){ if(s !== S){ res(); return; } if(k <= 0){ c.hidden = true; s.contagem = false; res(); return; } c.textContent = k; k--; setTimeout(passo, 1000); };
      passo();
    });
  }

  function manterEcra(on){
    try{
      if(on && S && navigator.wakeLock && !S.wl){ var s = S; navigator.wakeLock.request('screen').then(function(w){ if(s === S) s.wl = w; else w.release(); }).catch(function(){}); }
      if(!on && S && S.wl){ S.wl.release().catch(function(){}); S.wl = null; }
    }catch(e){}
  }

  /* ------------------------------ gravação ------------------------------ */
  function audioBps(){ return S.modo.s <= 60 ? 128000 : 96000; }
  function bitrate(h){
    var alvo = (S.limiteMB * 1048576 * 8 * 0.85) / S.modo.s - audioBps();
    var teto = h >= 1200 ? 2000000 : 1500000;
    return Math.floor(Math.min(teto, Math.max(350000, alvo)));
  }

  async function carregarBotao(){
    if(!S || S.contagem) return;
    if(!S.stream){ ligarCamera(); return; }
    if(S.modo.foto){ tirarFoto(); return; }
    var s = S;
    if(!S.rec){
      if(S.tempoCont){ await fazerContagem(S.tempoCont); if(s !== S || !S.stream) return; }
      iniciarGravacao(); return;
    }
    if(S.rec.state === 'recording'){ S.rec.pause(); acumular(); S.marcas.push(S.elapsed); atualizarUI(); }
    else if(S.rec.state === 'paused'){
      if(S.tempoCont){ await fazerContagem(S.tempoCont); if(s !== S || !S.rec || S.rec.state !== 'paused') return; }
      S.rec.resume(); S.t0 = performance.now(); atualizarUI();
    }
  }

  function prepararTela(){
    var v = q('gvPv'), sw = v.videoWidth || 720, sh = v.videoHeight || 1280;
    var r = recorte(sw, sh, 1), alvo = 1280;   // 720p: boa qualidade no telemóvel e ficheiros leves
    var h = Math.max(320, Math.min(alvo, Math.round(r.h))); h -= h % 2;
    var w = Math.round(h * 9 / 16); w -= w % 2;
    S.cv = document.createElement('canvas'); S.cv.width = w; S.cv.height = h;
    S.ctx = S.cv.getContext('2d', { alpha:false });
    S.ctx.fillStyle = '#000'; S.ctx.fillRect(0, 0, w, h);
    desenharQuadro();
  }
  function desenharQuadro(){
    var v = q('gvPv'); if(!S || !S.ctx || !v) return;
    var sw = v.videoWidth, sh = v.videoHeight; if(!sw || !sh || v.readyState < 2) return;
    var r = recorte(sw, sh, zoomDigital());
    try{ S.ctx.drawImage(v, r.x, r.y, r.w, r.h, 0, 0, S.cv.width, S.cv.height); }catch(e){}
  }
  function loop(){
    if(!S || !S.desenhando) return;
    desenharQuadro();
    var v = q('gvPv');
    if(v && v.requestVideoFrameCallback){ S.vfc = v.requestVideoFrameCallback(loop); S.vfcEl = v; }
    else S.raf = requestAnimationFrame(loop);
  }
  function reiniciarLoop(){
    if(S.vfc != null && S.vfcEl && S.vfcEl.cancelVideoFrameCallback) S.vfcEl.cancelVideoFrameCallback(S.vfc);
    if(S.raf) cancelAnimationFrame(S.raf);
    S.vfc = null; S.raf = null; loop();
  }
  function pararTela(s){
    s = s || S; if(!s) return;
    s.desenhando = false;
    if(s.vfc != null && s.vfcEl && s.vfcEl.cancelVideoFrameCallback) try{ s.vfcEl.cancelVideoFrameCallback(s.vfc); }catch(e){}
    if(s.raf) cancelAnimationFrame(s.raf);
    if(s.cTrack) try{ s.cTrack.stop(); }catch(e){}
    s.vfc = s.raf = s.cTrack = null; s.cv = s.ctx = null;
  }

  function iniciarGravacao(){
    var mime = escolherMime(); S.chunks = []; S.bytes = 0; S.elapsed = 0; S.marcas = [];
    var fonte = S.stream, h = q('gvPv').videoHeight || 1280;
    if(S.tela){
      try{
        prepararTela(); S.desenhando = true; reiniciarLoop();
        var cs = S.cv.captureStream(30); S.cTrack = cs.getVideoTracks()[0];
        fonte = new MediaStream([S.cTrack].concat(S.stream.getAudioTracks()));
        h = S.cv.height;
      }catch(e){ pararTela(); S.tela = false; fonte = S.stream; if(!S.hw){ S.zMax = 1; S.zoom = 1; transformar(); zoomUI(); } }
    }
    var opts = { videoBitsPerSecond:bitrate(h), audioBitsPerSecond:audioBps() }; if(mime) opts.mimeType = mime;
    var rec;
    try{ rec = new MediaRecorder(fonte, opts); }
    catch(e){ try{ rec = new MediaRecorder(fonte); }catch(e2){ erro('Gravar aqui não é possível', 'Usa a câmara do telemóvel ou escolhe da galeria.', false); return; } }
    var s = S; S.rec = rec; S.mime = mime;
    rec.ondataavailable = function(e){ if(e.data && e.data.size){ s.chunks.push(e.data); s.bytes += e.data.size; } };
    rec.onstop = function(){ aoParar(s); };
    rec.onerror = function(){ toast('Erro na gravação'); };
    rec.start(1000); S.iniciado = true; S.t0 = performance.now();
    if(navigator.vibrate) try{ navigator.vibrate(15); }catch(e){}
    S.tick = setInterval(function(){
      if(s !== S || !s.rec || s.rec.state !== 'recording') return;
      var total = s.elapsed + (performance.now() - s.t0) / 1000;
      q('gvPill').textContent = fmtT(total) + ' / ' + fmtT(s.modo.s);
      q('gvSegFill').style.width = Math.min(100, total / s.modo.s * 100) + '%';
      if(total >= s.modo.s - 0.05){ toast('Chegaste ao tempo máximo'); concluirGravacao(); }
      else if(s.bytes >= s.limiteMB * 1048576 * 0.95){ toast('Chegaste ao limite de tamanho'); concluirGravacao(); }
    }, 100);
    atualizarUI();
  }
  function acumular(){ S.elapsed += (performance.now() - S.t0) / 1000; }

  function concluirGravacao(){
    if(!S || !S.rec) return;
    if(S.rec.state === 'recording') acumular();
    clearInterval(S.tick); S.tick = null;
    if(S.elapsed < 1){
      toast('Grava pelo menos 1 segundo');
      S.rec.onstop = null; try{ if(S.rec.state !== 'inactive') S.rec.stop(); }catch(e){}
      S.rec = null; S.iniciado = false; S.chunks = []; S.elapsed = 0; S.marcas = []; pararTela(); atualizarUI(); return;
    }
    try{ if(S.rec.state !== 'inactive') S.rec.stop(); }catch(e){}
  }

  async function aoParar(s){
    if(s !== S) return;
    var tipo = ((s.rec && s.rec.mimeType) || s.mime || 'video/webm').split(';')[0] || 'video/webm';
    var blob = new Blob(s.chunks, { type:tipo }), dur = s.elapsed;
    s.rec = null; s.iniciado = false; s.chunks = []; pararTela(s);
    if(!blob.size){ toast('A gravação saiu vazia. Tenta outra vez.'); s.elapsed = 0; s.marcas = []; atualizarUI(); return; }
    if(tipo.indexOf('webm') >= 0){ try{ blob = await corrigirWebm(blob, dur * 1000); }catch(e){} }
    if(s !== S) return;
    var cb = s.op.onVideo; fechar(true);
    if(cb) cb({ blob:blob, tipo:tipo, ext:tipo.indexOf('mp4') >= 0 ? 'mp4' : 'webm', dur:dur, modo:s.modo.s });
  }

  function recomecar(){
    if(!S || !confirm('Apagar a gravação e recomeçar?')) return;
    clearInterval(S.tick); S.tick = null;
    if(S.rec){ S.rec.onstop = null; S.rec.ondataavailable = null; try{ if(S.rec.state !== 'inactive') S.rec.stop(); }catch(e){} }
    pararTela();
    S.rec = null; S.iniciado = false; S.chunks = []; S.bytes = 0; S.elapsed = 0; S.marcas = []; atualizarUI();
  }

  /* ------------------------------ foto ------------------------------ */
  async function tirarFoto(){
    var s = S;
    if(S.tempoCont){ await fazerContagem(S.tempoCont); if(s !== S) return; }
    var v = q('gvPv'), sw = v.videoWidth, sh = v.videoHeight;
    if(!sw || !sh){ toast('A câmara ainda está a abrir…'); return; }
    var r = recorte(sw, sh, zoomDigital()), k = Math.min(1, 1920 / r.h);
    var c = document.createElement('canvas'); c.width = Math.round(r.w * k); c.height = Math.round(r.h * k);
    c.getContext('2d').drawImage(v, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
    var fx = q('gvFx'); fx.classList.add('on'); setTimeout(function(){ fx.classList.remove('on'); }, 60);
    if(navigator.vibrate) try{ navigator.vibrate(10); }catch(e){}
    c.toBlob(function(b){
      if(s !== S) return;
      if(!b){ toast('Não foi possível tirar a foto'); return; }
      var cb = s.op.onFoto; setTimeout(function(){ fechar(true); if(cb) cb({ blob:b, tipo:'image/jpeg' }); }, 180);
    }, 'image/jpeg', 0.9);
  }

  /* ------------------------------ WebM com duração ------------------------------
     O Chrome grava WebM sem duração (não dá para avançar/recuar). Isto escreve a duração no ficheiro. */
  function lerId(b, i){ if(i >= b.length) return null; var x = b[i], n = 1, m = 0x80; while(n <= 4 && !(x & m)){ n++; m >>= 1; } if(n > 4 || i + n > b.length) return null; var v = 0; for(var k = 0; k < n; k++) v = v * 256 + b[i+k]; return { n:n, v:v }; }
  function lerTam(b, i){ if(i >= b.length) return null; var x = b[i], n = 1, m = 0x80; while(n <= 8 && !(x & m)){ n++; m >>= 1; } if(n > 8 || i + n > b.length) return null; var v = x & (m - 1), uns = v === (m - 1); for(var k = 1; k < n; k++){ v = v * 256 + b[i+k]; if(b[i+k] !== 255) uns = false; } return { n:n, v:v, desconhecido:uns }; }
  async function corrigirWebm(blob, ms){
    if(!(ms > 0) || !blob.slice) return blob;
    var b = new Uint8Array(await blob.slice(0, Math.min(blob.size, 65536)).arrayBuffer());
    var id = lerId(b, 0); if(!id || id.v !== 0x1A45DFA3) return blob;
    var t = lerTam(b, id.n); if(!t) return blob;
    var i = id.n + t.n + t.v;
    id = lerId(b, i); if(!id || id.v !== 0x18538067) return blob;
    t = lerTam(b, i + id.n); if(!t || !t.desconhecido) return blob;   // só quando o segmento tem tamanho "desconhecido" (como o MediaRecorder grava)
    i += id.n + t.n;
    for(var volta = 0; volta < 24; volta++){
      id = lerId(b, i); if(!id) return blob;
      t = lerTam(b, i + id.n); if(!t || t.desconhecido) return blob;
      var dados = i + id.n + t.n, fim = dados + t.v;
      if(id.v === 0x114D9B74 || id.v === 0x1F43B675) return blob;     // SeekHead (posições mudariam) ou Cluster antes do Info
      if(id.v === 0x1549A966){
        if(fim > b.length) return blob;
        var escala = 1000000, j = dados;
        while(j < fim){
          var cid = lerId(b, j); if(!cid) return blob; var cs = lerTam(b, j + cid.n); if(!cs) return blob; var cd = j + cid.n + cs.n;
          if(cid.v === 0x4489) return blob;                              // já tem duração
          if(cid.v === 0x2AD7B1){ escala = 0; for(var k = 0; k < cs.v; k++) escala = escala * 256 + b[cd+k]; }
          j = cd + cs.v;
        }
        var du = new Uint8Array(11); du[0] = 0x44; du[1] = 0x89; du[2] = 0x88;
        new DataView(du.buffer).setFloat64(3, ms * 1e6 / (escala || 1e6));
        var novo = t.v + 11, tam = new Uint8Array(8), r = novo; tam[0] = 0x01;
        for(var p = 7; p >= 1; p--){ tam[p] = r % 256; r = Math.floor(r / 256); }
        return new Blob([blob.slice(0, i), b.slice(i, i + id.n), tam, b.slice(dados, fim), du, blob.slice(fim)], { type:blob.type });
      }
      i = fim;
      if(i >= b.length) return blob;
    }
    return blob;
  }

  /* ------------------------------ sair da página / minimizar ------------------------------ */
  document.addEventListener('visibilitychange', function(){
    if(!S) return;
    if(document.hidden){ if(S.rec && S.rec.state === 'recording'){ S.rec.pause(); acumular(); S.marcas.push(S.elapsed); atualizarUI(); } S.wl = null; }
    else manterEcra(true);
  });

  window.Gravador = {
    abrir:abrir,
    fechar:fechar,
    ocupado:function(){ return !!(S && S.iniciado); },
    aberto:function(){ return !!S; },
    corrigirWebm:corrigirWebm
  };
})();
