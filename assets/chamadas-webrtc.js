/* Chamadas de voz/vídeo 3W — sinalização Supabase Realtime + media WebRTC. */
(function () {
  'use strict';

  const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];
  const RING_MS = 45000;
  let sb = null, getMe = null, getPeer = null, aviso = null, getAvatar = null;
  let inbox = null, callChannel = null, active = null, started = false;
  let ui = null, onCallLogged = null;
  let ringAudio = null;

  const BASE = ((document.currentScript && document.currentScript.src) || '').replace(/chamadas-webrtc\.js.*$/, '');
  const logoSrc = () => { try { const u = localStorage.getItem('rd_logo_url'); if (u) return u; } catch (_) {} return BASE + 'logo-small.png'; };
  const byId = (id) => document.getElementById(id);
  const svg = {
    mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2.5" width="6" height="12" rx="3"></rect><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5M8.5 21.5h7"></path><path class="sl" d="M4 4l16 16"></path></svg>',
    speaker: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"></path><path d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10"></path></svg>',
    camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7H8l1.3-2h5.4L16 7h2.5A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"></path><circle cx="12" cy="13" r="3.4"></circle><path class="sl" d="M4 4l16 16"></path></svg>',
    flip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6.5v4h-4M4 17.5v-4h4"></path><path d="M18.3 10A7 7 0 0 0 6 7.8M5.7 14A7 7 0 0 0 18 16.2"></path></svg>',
    end: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14.5c4.7-4.2 11.3-4.2 16 0l-2.2 4.2a1 1 0 0 1-1.4.4l-2.8-1.6a1 1 0 0 1-.5-1.1l.4-1.5a10 10 0 0 0-3 0l.4 1.5a1 1 0 0 1-.5 1.1l-2.8 1.6a1 1 0 0 1-1.4-.4z"></path></svg>',
    accept: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14.5c4.7-4.2 11.3-4.2 16 0l-2.2 4.2a1 1 0 0 1-1.4.4l-2.8-1.6a1 1 0 0 1-.5-1.1l.4-1.5a10 10 0 0 0-3 0l.4 1.5a1 1 0 0 1-.5 1.1l-2.8 1.6a1 1 0 0 1-1.4-.4z"></path></svg>'
  };

  function addStyle() {
    if (byId('rdcStyles')) return;
    const style = document.createElement('style');
    style.id = 'rdcStyles';
    style.textContent = `
      .call-action{color:var(--gold-light)!important}
      .call-action:disabled{opacity:.35;cursor:not-allowed}
      #rdcLayer{position:fixed;inset:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 10%,rgba(212,175,55,.22),transparent 46%),#000;font-family:Inter,system-ui,-apple-system,sans-serif}
      #rdcLayer[hidden]{display:none}
      .rdc-panel{position:relative;width:min(100%,410px);height:min(92vh,840px);min-height:560px;display:flex;flex-direction:column;align-items:center;overflow:hidden;color:#fff;background:radial-gradient(120% 55% at 50% 22%,#1a150a 0%,#0b0906 52%,#050505 100%);border:1.5px solid rgba(212,175,55,.72);border-radius:44px;box-shadow:0 0 0 1px rgba(255,220,107,.1),0 0 60px rgba(212,175,55,.18),0 30px 100px rgba(0,0,0,.75);animation:rdcIn .28s cubic-bezier(.2,.8,.2,1)}
      @keyframes rdcIn{from{opacity:0;transform:translateY(16px) scale(.98)}to{opacity:1;transform:none}}
      .rdc-logo{display:flex;align-items:center;gap:9px;font:700 22px/1 'Fraunces',Georgia,serif;color:#e8c45a}
      .rdc-logo img{width:30px;height:30px;border-radius:50%;object-fit:cover;background:#15110a}
      .rdc-brand{position:relative;z-index:2;margin-top:calc(34px + env(safe-area-inset-top));display:flex;flex-direction:column;align-items:center;gap:9px}
      .rdc-tag{font-size:8.5px;font-weight:700;letter-spacing:.24em;color:#c9a73f;text-align:center}
      .rdc-stage{position:relative;z-index:2;flex:1;width:100%;display:flex;align-items:center;justify-content:center;min-height:0}
      .rdc-avatar{position:relative;width:min(44vw,172px);height:min(44vw,172px);min-width:128px;min-height:128px;border-radius:50%;border:4px solid transparent;background:linear-gradient(#15110a,#15110a) padding-box,linear-gradient(145deg,#f6e2a0,#c9a227 55%,#7a5d12) border-box;box-shadow:0 0 70px rgba(212,175,55,.22)}
      .rdc-avatar:before,.rdc-avatar:after{content:'';position:absolute;border-radius:50%;pointer-events:none}
      .rdc-avatar:before{inset:-18px;border:1px solid rgba(212,175,55,.5)}
      .rdc-avatar:after{inset:-38px;border:1px solid rgba(212,175,55,.2)}
      .rdc-panel.ringing .rdc-avatar:before{animation:rdcRing 1.8s ease-out infinite}
      @keyframes rdcRing{0%{transform:scale(.94);opacity:.9}100%{transform:scale(1.16);opacity:0}}
      .rdc-avatar .ph{width:100%;height:100%;border-radius:50%;overflow:hidden;display:grid;place-items:center;font:700 56px/1 'Fraunces',Georgia,serif;color:#e8c45a}
      .rdc-avatar .ph img{width:100%;height:100%;object-fit:cover}
      .rdc-who{position:relative;z-index:2;text-align:center;padding:0 20px 18px}
      .rdc-name{font:700 26px/1.15 Inter,system-ui,sans-serif;color:#fff}
      .rdc-state{margin-top:7px;color:#d3ccb9;font-size:15px}
      .rdc-timer{margin-top:5px;min-height:20px;color:#a9a392;font-size:15px;font-variant-numeric:tabular-nums}
      .rdc-vhead{display:none}
      .rdc-remote{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#090909;display:none;z-index:0}
      .rdc-remote.visible{display:block}
      .rdc-local{position:absolute;right:14px;top:calc(16px + env(safe-area-inset-top));width:min(27%,108px);aspect-ratio:3/4;object-fit:cover;background:#151515;border:2px solid rgba(255,255,255,.88);border-radius:16px;box-shadow:0 8px 25px rgba(0,0,0,.45);display:none;z-index:4;transform:scaleX(-1)}
      .rdc-local.back{transform:none}
      .rdc-local.visible{display:block}
      .rdc-controls{position:relative;z-index:4;width:100%;display:flex;align-items:flex-start;justify-content:center;gap:22px;padding:4px 18px calc(40px + env(safe-area-inset-bottom));min-height:128px}
      .rdc-control{position:relative;width:60px;height:60px;display:grid;place-items:center;border-radius:50%;background:#262626;border:1px solid rgba(255,255,255,.06);color:#fff;transition:transform .15s,background .15s}
      .rdc-control:active{transform:scale(.93)}
      .rdc-control:after{content:attr(data-label);position:absolute;top:calc(100% + 9px);left:50%;transform:translateX(-50%);font-size:11.5px;font-weight:500;color:#d8d2c2;white-space:nowrap}
      .rdc-control svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
      .rdc-control .sl{display:none}
      .rdc-control.on{background:#fff;color:#111}
      .rdc-control.on .sl{display:block}
      .rdc-control.end,.rdc-control.decline{background:#e0343b;box-shadow:0 8px 24px rgba(224,52,59,.32)}
      .rdc-control.end svg,.rdc-control.decline svg,.rdc-control.accept svg{fill:currentColor;stroke:none;width:28px;height:28px}
      .rdc-control.accept{background:#1fb26b;box-shadow:0 8px 24px rgba(31,178,107,.3)}
      .rdc-control.accept svg{transform:rotate(135deg)}
      .rdc-control[hidden]{display:none}
      /* vídeo ligado: ecrã cheio como no iPhone */
      .rdc-panel.video.live .rdc-brand,.rdc-panel.video.live .rdc-stage,.rdc-panel.video.live .rdc-who{display:none}
      .rdc-panel.video.live{justify-content:flex-end;background:#000}
      .rdc-panel.video.live:before{content:'';position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(180deg,rgba(0,0,0,.55),transparent 24%,transparent 62%,rgba(0,0,0,.7))}
      .rdc-panel.video.live .rdc-vhead{display:flex;flex-direction:column;gap:3px;position:absolute;z-index:3;left:18px;top:calc(18px + env(safe-area-inset-top))}
      .rdc-vhead .rdc-logo{font-size:17px}.rdc-vhead .rdc-logo img{width:22px;height:22px}
      .rdc-vt{font-size:14px;font-weight:500;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.6)}
      .rdc-vtime{font-size:13px;color:#e6e1d3;font-variant-numeric:tabular-nums;text-shadow:0 1px 4px rgba(0,0,0,.6)}
      .rdc-panel.video.live .rdc-control{background:rgba(32,32,32,.62);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-color:rgba(255,255,255,.1)}
      .rdc-panel.video.live .rdc-control.on{background:#fff}
      .rdc-panel.video.live .rdc-control.end{background:#e0343b}
      .rdc-panel.video.live .rdc-control:after{text-shadow:0 1px 4px rgba(0,0,0,.7);color:#fff}
      @media(max-width:520px){#rdcLayer{padding:0}.rdc-panel{width:100%;height:100%;min-height:0;border:0;border-radius:0;box-shadow:none}}
      @media(prefers-reduced-motion:reduce){.rdc-panel,.rdc-panel.ringing .rdc-avatar:before{animation:none}}
    `;
    document.head.appendChild(style);
  }

  function makeButton(id, label, icon, cls, short) {
    const b = document.createElement('button');
    b.type = 'button'; b.id = id; b.className = 'rdc-control ' + (cls || '');
    b.setAttribute('aria-label', label); b.title = label; b.innerHTML = icon;
    b.dataset.label = short || label;
    return b;
  }

  function ensureUi() {
    if (ui) return;
    addStyle();
    const layer = document.createElement('div');
    layer.id = 'rdcLayer'; layer.hidden = true;
    layer.setAttribute('role', 'dialog'); layer.setAttribute('aria-modal', 'true'); layer.setAttribute('aria-label', 'Chamada 3W');
    const panel = document.createElement('div'); panel.className = 'rdc-panel voice';
    panel.innerHTML =
      '<video class="rdc-remote" id="rdcRemote" autoplay playsinline></video>' +
      '<div class="rdc-vhead"><div class="rdc-logo"><img alt=""><b>3W</b></div><div class="rdc-vt">Chamada de vídeo</div><div class="rdc-vtime" id="rdcVTime">00:00</div></div>' +
      '<video class="rdc-local" id="rdcLocal" autoplay playsinline muted></video>' +
      '<div class="rdc-brand"><div class="rdc-logo"><img alt=""><b>3W</b></div><div class="rdc-tag">SOM, O RITMO QUE NOS CONECTA.</div></div>' +
      '<div class="rdc-stage"><div class="rdc-avatar" id="rdcAvatar"><div class="ph" id="rdcPhoto"></div></div></div>' +
      '<div class="rdc-who"><div class="rdc-name" id="rdcName">Chamada</div><div class="rdc-state" id="rdcState">A preparar…</div><div class="rdc-timer" id="rdcTimer"></div></div>' +
      '<audio id="rdcAudio" autoplay></audio>' +
      '<div class="rdc-controls" id="rdcControls"></div>';
    layer.appendChild(panel); document.body.appendChild(layer);
    panel.querySelectorAll('.rdc-logo img').forEach((im) => { im.src = logoSrc(); });
    const controls = byId('rdcControls');
    const camera = makeButton('rdcCamera', 'Desligar câmara', svg.camera, '', 'Câmera');
    const mute = makeButton('rdcMute', 'Silenciar microfone', svg.mic, '', 'Silenciar');
    const speaker = makeButton('rdcSpeaker', 'Viva-voz', svg.speaker, '', 'Viva-voz');
    const flip = makeButton('rdcFlip', 'Trocar de câmara', svg.flip, '', 'Trocar');
    const accept = makeButton('rdcAccept', 'Atender chamada', svg.accept, 'accept', 'Atender');
    const decline = makeButton('rdcDecline', 'Recusar chamada', svg.end, 'decline', 'Recusar');
    const end = makeButton('rdcEnd', 'Terminar chamada', svg.end, 'end', 'Encerrar');
    controls.append(camera, mute, speaker, flip, accept, decline, end);
    ui = { layer, panel, name:byId('rdcName'), state:byId('rdcState'), timer:byId('rdcTimer'), vtime:byId('rdcVTime'), avatar:byId('rdcAvatar'), photo:byId('rdcPhoto'), remote:byId('rdcRemote'), local:byId('rdcLocal'), audio:byId('rdcAudio'), mute, speaker, camera, flip, accept, decline, end };
    mute.addEventListener('click', toggleMute);
    speaker.addEventListener('click', toggleSpeaker);
    camera.addEventListener('click', toggleCamera);
    flip.addEventListener('click', switchCamera);
    accept.addEventListener('click', acceptCall);
    decline.addEventListener('click', () => finish('rejected'));
    end.addEventListener('click', endCall);
  }

  function inform(text, ms) { try { if (typeof aviso === 'function') aviso(text, ms); } catch (_) {} }
  function stopRingtone() {
    if (!ringAudio) return;
    try { ringAudio.pause(); ringAudio.currentTime = 0; ringAudio.src = ''; } catch (_) {}
    ringAudio = null;
  }
  function startRingtone() {
    stopRingtone();
    try {
      const audio = new Audio('/assets/chamada-toque.mp3');
      audio.preload = 'auto';
      audio.loop = true;
      audio.volume = .92;
      ringAudio = audio;
      const tocar = audio.play();
      if (tocar && tocar.catch) tocar.catch(() => {
        // Alguns navegadores bloqueiam áudio sem gesto; a vibração/notificação continua ativa.
      });
    } catch (_) {}
  }
  function me() { try { return getMe && getMe(); } catch (_) { return null; } }
  function show(c) {
    ensureUi();
    const isIncoming = c.role === 'receiver' && c.status === 'ringing';
    const connected = c.status === 'accepted';
    const video = c.media === 'video';
    ui.layer.hidden = false;
    ui.panel.className = 'rdc-panel ' + (video ? 'video' : 'voice') + (isIncoming ? ' incoming' : '') + (connected ? ' connected' : ' ringing');
    ui.name.textContent = c.peerName || 'Utilizador 3W';
    let avatarHtml = '';
    try { avatarHtml = (getAvatar && getAvatar(c.peerId, c.peerName)) || ''; } catch (_) {}
    if (avatarHtml) ui.photo.innerHTML = avatarHtml; else ui.photo.textContent = (c.peerName || '3W').trim().charAt(0).toUpperCase() || '3W';
    ui.remote.classList.remove('visible');
    ui.local.classList.remove('visible', 'back');
    ui.remote.srcObject = null; ui.local.srcObject = null; ui.audio.srcObject = null;
    ui.state.textContent = isIncoming ? `Chamada de ${video ? 'vídeo' : 'voz'} recebida` : connected ? (video ? 'Chamada de vídeo' : 'Chamada de voz') : 'A chamar…';
    ui.timer.textContent = ''; ui.vtime.textContent = '00:00';
    ui.accept.hidden = !isIncoming; ui.decline.hidden = !isIncoming;
    ui.end.hidden = isIncoming;
    ui.mute.hidden = !connected;
    ui.speaker.hidden = !connected || video;
    ui.camera.hidden = !connected || !video;
    ui.flip.hidden = !connected || !video;
    ui.mute.classList.toggle('on', !!c.muted);
    ui.camera.classList.toggle('on', !!c.cameraOff);
  }

  function setState(text) { if (ui) ui.state.textContent = text; }
  function timeLabel() {
    if (!active || !active.acceptedAt) return '00:00';
    const sec = Math.max(0, Math.floor((Date.now() - active.acceptedAt) / 1000));
    return `${String(Math.floor(sec / 60)).padStart(2,'0')}:${String(sec % 60).padStart(2,'0')}`;
  }
  function renderConnected() {
    if (!active || !ui) return;
    active.status = 'accepted';
    const video = active.media === 'video';
    ui.panel.classList.remove('ringing', 'incoming'); ui.panel.classList.add('connected');
    ui.accept.hidden = true; ui.decline.hidden = true; ui.end.hidden = false;
    ui.mute.hidden = false; ui.speaker.hidden = video; ui.camera.hidden = !video; ui.flip.hidden = !video;
    ui.state.textContent = video ? 'Chamada de vídeo' : 'Chamada de voz';
    const tick = () => { ui.timer.textContent = timeLabel(); ui.vtime.textContent = ui.timer.textContent; };
    tick();
    if (!active.clock) active.clock = setInterval(() => { if (active && active.status === 'accepted') tick(); }, 1000);
    if (!active.heartbeat) {
      const id = active.id;
      active.heartbeat = setInterval(() => {
        if (active && active.id === id && active.status === 'accepted') sb.rpc('rd_call_heartbeat', { p_call_id:id }).catch(() => {});
      }, 25000);
    }
  }

  async function resolveName(uid) {
    const peer = getPeer && getPeer();
    if (peer && peer.id === uid && peer.name) return peer.name;
    try {
      const { data } = await sb.rpc('chat_user_names', { ids: [uid] });
      const row = data && data[0];
      return row && (row.full_name || (row.username ? '@' + row.username : '')) || 'Utilizador 3W';
    } catch (_) { return 'Utilizador 3W'; }
  }

  function startRingTimeout(c) {
    clearTimeout(c.ringTimer);
    const elapsed = Math.max(0, Date.now() - new Date(c.createdAt || Date.now()).getTime());
    const left = Math.max(0, RING_MS - elapsed);
    c.ringTimer = setTimeout(async () => {
      if (!active || active.id !== c.id || active.status !== 'ringing') return;
      if (c.role === 'caller') {
        await finish('missed');
      } else {
        cleanup();
      }
      inform(c.role === 'caller' ? 'Ninguém atendeu à chamada.' : 'Chamada não atendida.', 3500);
    }, left);
  }

  function onIncoming(row) {
    if (!row || row.receiver_id !== me() || row.status !== 'ringing' || new Date(row.expires_at).getTime() <= Date.now()) return;
    if (active) {
      if (active.id === row.id) return;
      transition(row.id, 'rejected').catch(() => {});
      return;
    }
    (async () => {
      const name = await resolveName(row.caller_id);
      if (active) return;
      active = { id:row.id, role:'receiver', peerId:row.caller_id, peerName:name, media:row.media_type, status:'ringing', createdAt:row.created_at, candidates:[], seen:new Set(), local:null, pc:null };
      show(active); startRingtone(); startRingTimeout(active);
      if (navigator.vibrate) { try { navigator.vibrate([180,100,180]); } catch (_) {} }
      await attachCallChannel(active);
    })();
  }

  async function subscribeInbox() {
    const uid = me(); if (!uid || !sb) return;
    try {
      if (inbox) await sb.removeChannel(inbox);
      inbox = sb.channel('rd-call-inbox-' + uid)
        .on('postgres_changes', { event:'INSERT', schema:'public', table:'call_sessions', filter:'receiver_id=eq.' + uid }, (p) => onIncoming(p.new))
        .subscribe();
      const url = new URL(location.href);
      const callId = url.searchParams.get('call');
      let q = sb.from('call_sessions').select('*').eq('receiver_id', uid).eq('status','ringing').gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(1);
      if (callId && /^[0-9a-f-]{36}$/i.test(callId)) q = sb.from('call_sessions').select('*').eq('id',callId).eq('receiver_id',uid).eq('status','ringing').gt('expires_at',new Date().toISOString()).limit(1);
      const { data } = await q;
      if (data && data[0]) onIncoming(data[0]);
    } catch (_) {}
  }

  async function attachCallChannel(c) {
    if (!c || !sb) return;
    if (callChannel) { try { await sb.removeChannel(callChannel); } catch (_) {} callChannel = null; }
    const channel = sb.channel('rd-call-' + c.id)
      .on('postgres_changes', { event:'UPDATE', schema:'public', table:'call_sessions', filter:'id=eq.' + c.id }, (p) => onSessionUpdate(p.new))
      .on('postgres_changes', { event:'INSERT', schema:'public', table:'call_signals', filter:'call_id=eq.' + c.id }, (p) => receiveSignal(p.new));
    callChannel = channel;
    await new Promise((resolve) => {
      let done = false;
      const timer = setTimeout(() => { if (!done) { done = true; resolve(false); } }, 10000);
      channel.subscribe((status) => {
        if (status === 'SUBSCRIBED' && !done) { done = true; clearTimeout(timer); resolve(true); }
        if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') && !done) { done = true; clearTimeout(timer); resolve(false); }
      });
    });
    if (!active || active.id !== c.id) return;
    const { data, error } = await sb.from('call_signals').select('*').eq('call_id', c.id).order('created_at',{ascending:true}).limit(100);
    if (!error && data) for (const signal of data) await receiveSignal(signal);
  }

  async function transition(id, status) {
    const { error } = await sb.rpc('rd_call_transition', { p_call_id:id, p_status:status });
    if (error) throw error;
  }

  async function sendSignal(c, type, payload) {
    if (!c || !sb) return false;
    const { error } = await sb.from('call_signals').insert({ call_id:c.id, sender_id:me(), signal_type:type, payload });
    if (error) { console.warn('3W call signal failed', error.message); return false; }
    return true;
  }

  function setupPeer(c) {
    if (c.pc) return c.pc;
    const pc = new RTCPeerConnection({ iceServers:ICE_SERVERS });
    c.pc = pc; c.remoteStream = new MediaStream(); c.iceQueue = c.iceQueue || [];
    if (c.local) c.local.getTracks().forEach((track) => pc.addTrack(track, c.local));
    pc.onicecandidate = (event) => { if (event.candidate && active && active.id === c.id) sendSignal(c, 'ice', event.candidate.toJSON ? event.candidate.toJSON() : event.candidate); };
    pc.ontrack = (event) => {
      if (!active || active.id !== c.id) return;
      const stream = event.streams && event.streams[0];
      if (stream) c.remoteStream = stream;
      else if (!c.remoteStream.getTracks().some((t) => t.id === event.track.id)) c.remoteStream.addTrack(event.track);
      if (ui) {
        if (c.media === 'video') { ui.remote.srcObject = c.remoteStream; ui.remote.classList.add('visible'); ui.panel.classList.add('live'); ui.audio.srcObject = null; }
        else { ui.audio.srcObject = c.remoteStream; ui.remote.srcObject = null; }
        const play = c.media === 'video' ? ui.remote.play() : ui.audio.play();
        if (play && play.catch) play.catch(() => {});
      }
    };
    pc.onconnectionstatechange = () => {
      if (!active || active.id !== c.id) return;
      if (pc.connectionState === 'connected') { if (!c.acceptedAt) c.acceptedAt = Date.now(); renderConnected(); }
      if (pc.connectionState === 'failed') {
        setState('A ligação falhou.');
        finish(active.status === 'ringing' ? (active.role === 'caller' ? 'cancelled' : 'rejected') : 'ended');
      }
      if (pc.connectionState === 'disconnected') setState('A tentar restabelecer a ligação…');
    };
    if (ui && c.local && c.media === 'video') { ui.local.srcObject = c.local; ui.local.classList.add('visible'); ui.local.play().catch(() => {}); }
    return pc;
  }

  async function receiveSignal(signal) {
    if (!active || !signal || signal.call_id !== active.id || signal.sender_id === me()) return;
    if (active.seen.has(signal.id)) return;
    active.seen.add(signal.id);
    const c = active;
    try {
      if (signal.signal_type === 'offer') {
        c.offer = signal.payload;
        if (c.role === 'receiver' && c.status === 'accepted') await answerOffer(c, signal.payload);
      } else if (signal.signal_type === 'answer' && c.role === 'caller' && c.pc) {
        if (!c.pc.currentRemoteDescription) await c.pc.setRemoteDescription(new RTCSessionDescription(signal.payload));
        await flushIce(c);
      } else if (signal.signal_type === 'ice') {
        if (c.pc && c.pc.remoteDescription) await c.pc.addIceCandidate(new RTCIceCandidate(signal.payload));
        else (c.iceQueue = c.iceQueue || []).push(signal.payload);
      }
    } catch (err) { console.warn('3W call negotiation failed', err); setState('Não foi possível negociar a ligação.'); }
  }

  async function flushIce(c) {
    if (!c.pc || !c.pc.remoteDescription || !c.iceQueue) return;
    const queue = c.iceQueue.splice(0);
    for (const candidate of queue) { try { await c.pc.addIceCandidate(new RTCIceCandidate(candidate)); } catch (_) {} }
  }

  async function answerOffer(c, offer) {
    if (c.answering || !c.pc || !offer) return;
    c.answering = true;
    try {
      if (!c.pc.currentRemoteDescription) await c.pc.setRemoteDescription(new RTCSessionDescription(offer));
      await flushIce(c);
      const answer = await c.pc.createAnswer();
      await c.pc.setLocalDescription(answer);
      const enviada = await sendSignal(c, 'answer', c.pc.localDescription.toJSON ? c.pc.localDescription.toJSON() : c.pc.localDescription);
      if (!enviada) { setState('Não foi possível enviar a resposta da chamada.'); finish('ended'); }
    } finally { c.answering = false; }
  }

  async function startCall(kind) {
    if (!sb || active) { if (active) inform('Já tens uma chamada activa.'); return; }
    const peer = getPeer && getPeer();
    if (!peer || !peer.id) { inform('Abre primeiro uma conversa.'); return; }
    if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.RTCPeerConnection) {
      inform('As chamadas precisam de HTTPS e de um navegador compatível.', 4000); return;
    }
    let local;
    try { local = await navigator.mediaDevices.getUserMedia({ audio:true, video:kind === 'video' ? { facingMode:{ ideal:'user' } } : false }); }
    catch (err) { inform(err && err.name === 'NotAllowedError' ? 'Autoriza o microfone' + (kind === 'video' ? ' e a câmara' : '') + ' nas definições do navegador.' : 'Não foi possível aceder ao microfone/câmara.', 4500); return; }
    const { data:id, error } = await sb.rpc('rd_call_start', { p_receiver_id:peer.id, p_media_type:kind });
    if (error || !id) {
      local.getTracks().forEach((t) => t.stop());
      inform(error && /CALL_BUSY/.test(error.message) ? 'Tu ou a outra pessoa já estão numa chamada.' : 'Não foi possível iniciar. Confirma se a migração SQL já foi executada.', 4500);
      return;
    }
    active = { id, role:'caller', peerId:peer.id, peerName:peer.name || 'Utilizador 3W', media:kind, status:'ringing', createdAt:new Date().toISOString(), local, pc:null, candidates:[], seen:new Set(), iceQueue:[] };
    show(active); startRingTimeout(active);
    setupPeer(active);
    await attachCallChannel(active);
    if (!active || active.id !== id) return;
    try {
      const offer = await active.pc.createOffer();
      await active.pc.setLocalDescription(offer);
      const enviada = await sendSignal(active, 'offer', active.pc.localDescription.toJSON ? active.pc.localDescription.toJSON() : active.pc.localDescription);
      if (!enviada) { inform('Não foi possível enviar o convite. Confirma as tabelas e permissões SQL.'); await finish('cancelled'); return; }
      if (window.RDPush && typeof window.RDPush.notificar === 'function') window.RDPush.notificar('chamada_entrada', { call_id:id });
    } catch (err) {
      console.warn('3W call start failed', err); inform('Não foi possível iniciar a chamada.'); finish('cancelled');
    }
  }

  async function acceptCall() {
    const c = active;
    if (!c || c.role !== 'receiver' || c.status !== 'ringing') return;
    if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { inform('As chamadas precisam de HTTPS e de um navegador compatível.'); return; }
    try {
      c.local = await navigator.mediaDevices.getUserMedia({ audio:true, video:c.media === 'video' ? { facingMode:{ ideal:'user' } } : false });
    } catch (err) { inform(err && err.name === 'NotAllowedError' ? 'Autoriza o microfone' + (c.media === 'video' ? ' e a câmara' : '') + ' para atender.' : 'Não foi possível aceder ao microfone/câmara.', 4500); return; }
    setupPeer(c);
    if (c.media === 'video' && ui) { ui.local.srcObject = c.local; ui.local.classList.add('visible'); ui.local.play().catch(() => {}); }
    try { await transition(c.id, 'accepted'); }
    catch (err) { c.local.getTracks().forEach((t) => t.stop()); c.local = null; inform('A chamada já não está disponível.'); cleanup(); return; }
    c.status = 'accepted'; c.acceptedAt = Date.now(); clearTimeout(c.ringTimer); renderConnected();
    if (c.offer) {
      try { await answerOffer(c, c.offer); }
      catch (err) { console.warn('3W answer failed', err); inform('Não foi possível responder à chamada.'); await finish('ended'); }
    }
  }

  async function finish(status) {
    const c = active; if (!c) return;
    stopRingtone();
    try { await transition(c.id, status); }
    catch (err) {
      console.warn('3W call transition failed', err && err.message);
      if (status !== 'ended') { try { await transition(c.id, 'ended'); } catch (_) {} }
    }
    cleanup();
    if (typeof onCallLogged === 'function' && ['rejected','cancelled','missed','ended'].includes(status)) { try { onCallLogged(c.id, status); } catch (_) {} }
  }
  function endCall() {
    if (!active) return;
    if (active.status === 'ringing') finish(active.role === 'caller' ? 'cancelled' : 'rejected');
    else finish('ended');
  }
  function onSessionUpdate(row) {
    if (!active || !row || row.id !== active.id) return;
    if (row.status === 'accepted') {
      active.status = 'accepted'; active.acceptedAt = active.acceptedAt || new Date(row.accepted_at || Date.now()).getTime(); renderConnected();
    } else if (['rejected','cancelled','missed','ended'].includes(row.status)) {
      if (active.status !== 'accepted') inform(row.status === 'rejected' ? 'A chamada foi recusada.' : row.status === 'missed' ? 'Chamada não atendida.' : 'A chamada terminou.', 3000);
      cleanup();
    }
  }

  function toggleMute() {
    if (!active || !active.local) return;
    active.muted = !active.muted;
    active.local.getAudioTracks().forEach((t) => { t.enabled = !active.muted; });
    ui.mute.classList.toggle('on', active.muted);
    ui.mute.setAttribute('aria-label', active.muted ? 'Ligar microfone' : 'Silenciar microfone');
    ui.mute.dataset.label = active.muted ? 'Ativar' : 'Silenciar';
    inform(active.muted ? 'Microfone silenciado' : 'Microfone ligado', 1400);
  }
  function toggleSpeaker() {
    if (!active || !ui || active.media === 'video') return;
    active.speakerOn = !active.speakerOn;
    if (ui.audio) ui.audio.muted = !active.speakerOn;
    ui.speaker.classList.toggle('on', active.speakerOn);
    ui.speaker.setAttribute('aria-label', active.speakerOn ? 'Desligar viva-voz' : 'Ligar viva-voz');
    inform(active.speakerOn ? 'Viva-voz ligado' : 'Viva-voz desligado', 1400);
  }
  function toggleCamera() {
    if (!active || !active.local) return;
    const tracks = active.local.getVideoTracks(); if (!tracks.length) return;
    active.cameraOff = !active.cameraOff;
    tracks.forEach((t) => { t.enabled = !active.cameraOff; });
    ui.camera.classList.toggle('on', active.cameraOff);
    ui.camera.setAttribute('aria-label', active.cameraOff ? 'Ligar câmara' : 'Desligar câmara');
    inform(active.cameraOff ? 'Câmara desligada' : 'Câmara ligada', 1400);
  }

  async function switchCamera() {
    if (!active || !active.local || active.media !== 'video') return;
    const atual = active.local.getVideoTracks()[0]; if (!atual) return;
    const proxima = active.facing === 'environment' ? 'user' : 'environment';
    try {
      const novo = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:{ exact:proxima } } });
      const faixa = novo.getVideoTracks()[0];
      const sender = active.pc && active.pc.getSenders().find((x) => x.track && x.track.kind === 'video');
      if (sender) await sender.replaceTrack(faixa);
      active.local.removeTrack(atual); try { atual.stop(); } catch (_) {}
      active.local.addTrack(faixa); faixa.enabled = !active.cameraOff;
      active.facing = proxima;
      ui.local.srcObject = active.local; ui.local.classList.toggle('back', proxima === 'environment');
    } catch (_) { inform('Não foi possível trocar de câmara neste aparelho.', 2200); }
  }

  async function cleanup() {
    const c = active;
    if (!c) return;
    active = null;
    clearTimeout(c.ringTimer); clearInterval(c.clock); clearInterval(c.heartbeat);
    if (c.pc) { try { c.pc.ontrack = null; c.pc.onicecandidate = null; c.pc.close(); } catch (_) {} }
    if (c.local) c.local.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} });
    stopRingtone();
    if (ui) {
      ui.layer.hidden = true; ui.remote.srcObject = null; ui.local.srcObject = null; ui.audio.srcObject = null;
      ui.remote.classList.remove('visible'); ui.local.classList.remove('visible', 'back'); ui.panel.classList.remove('live');
    }
    if (callChannel && sb) { const ch = callChannel; callChannel = null; try { await sb.removeChannel(ch); } catch (_) {} }
  }

  function init(options) {
    if (started || !options || !options.supabase) return;
    started = true; sb = options.supabase; getMe = options.getMe; getPeer = options.getPeer; getAvatar = options.getAvatar; aviso = options.aviso; onCallLogged = options.onCallLogged;
    ensureUi();
    const voice = byId('btnCallVoice'), video = byId('btnCallVideo');
    if (voice) voice.addEventListener('click', () => startCall('voice'));
    if (video) video.addEventListener('click', () => startCall('video'));
    if (!window.RTCPeerConnection || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      [voice,video].forEach((b) => { if (b) { b.disabled = true; b.title = 'Chamadas indisponíveis neste navegador'; } });
    }
    subscribeInbox();
  }

  window.RDCalls = { iniciar:init, terminar:endCall };
})();
