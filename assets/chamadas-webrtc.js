/* Chamadas de voz/vídeo 3W — sinalização Supabase Realtime + media WebRTC. */
(function () {
  'use strict';

  const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];
  const RING_MS = 45000;
  let sb = null, getMe = null, getPeer = null, aviso = null;
  let inbox = null, callChannel = null, active = null, started = false;
  let ui = null, onCallLogged = null;
  let ringAudio = null;

  const byId = (id) => document.getElementById(id);
  const svg = {
    mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2.5" width="6" height="12" rx="3"></rect><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5M8.5 21.5h7"></path></svg>',
    speaker: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"></path><path d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10"></path></svg>',
    camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2"></rect><path d="m16 10 5-3v10l-5-3z"></path></svg>',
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
      #rdcLayer{position:fixed;inset:0;z-index:120;background:radial-gradient(ellipse at 50% 18%,rgba(212,175,55,.18),transparent 48%),rgba(3,3,3,.97);display:flex;align-items:center;justify-content:center;padding:calc(14px + env(safe-area-inset-top)) 14px calc(14px + env(safe-area-inset-bottom));backdrop-filter:blur(18px)}
      #rdcLayer[hidden]{display:none}
      .rdc-panel{position:relative;width:min(100%,620px);height:min(100%,860px);min-height:480px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;overflow:hidden;border:1px solid rgba(212,175,55,.22);border-radius:30px;background:linear-gradient(180deg,rgba(24,22,16,.8),rgba(5,5,5,.96));box-shadow:0 30px 100px rgba(0,0,0,.55);animation:rdcIn .28s cubic-bezier(.2,.8,.2,1)}
      @keyframes rdcIn{from{opacity:0;transform:translateY(18px) scale(.98)}to{opacity:1;transform:none}}
      .rdc-panel:before{content:'';position:absolute;inset:0;pointer-events:none;background:linear-gradient(130deg,rgba(255,255,255,.08),transparent 32%)}
      .rdc-top{z-index:2;width:100%;padding:25px 20px 10px;text-align:center}
      .rdc-label{font-size:11px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:#cfbd7b;display:inline-flex;align-items:center;gap:7px}.rdc-label:before{content:'●';font-size:8px;color:#54d98a;animation:rdcBlink 1.1s ease-in-out infinite}@keyframes rdcBlink{50%{opacity:.3}}
      .rdc-name{margin-top:9px;font:700 clamp(23px,6vw,32px)/1.1 'Inter',system-ui,sans-serif;color:#fff}
      .rdc-state{margin-top:8px;color:#b5b1a5;font-size:14px}
      .rdc-stage{position:absolute;inset:110px 0 135px;display:flex;align-items:center;justify-content:center;overflow:hidden}
      .rdc-avatar{position:relative;width:clamp(110px,31vw,170px);height:clamp(110px,31vw,170px);border-radius:50%;display:flex;align-items:center;justify-content:center;font:800 58px 'Inter',system-ui,sans-serif;color:#171204;background:linear-gradient(145deg,#f4dfa0,#bd982e 68%,#755811);box-shadow:0 0 0 12px rgba(212,175,55,.07),0 0 75px rgba(212,175,55,.13);animation:rdcPulse 2.2s ease-in-out infinite}.rdc-panel.incoming .rdc-avatar:before,.rdc-panel.incoming .rdc-avatar:after{content:'';position:absolute;inset:-18px;border:1px solid rgba(241,215,122,.38);border-radius:50%;animation:rdcWave 2.2s ease-out infinite}.rdc-panel.incoming .rdc-avatar:after{animation-delay:1.1s}@keyframes rdcWave{0%{transform:scale(.78);opacity:.75}100%{transform:scale(1.28);opacity:0}}
      @keyframes rdcPulse{50%{box-shadow:0 0 0 22px rgba(212,175,55,.035),0 0 95px rgba(212,175,55,.2);transform:scale(1.025)}}
      .rdc-remote{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#090909;display:none}
      .rdc-remote.visible{display:block}
      .rdc-local{position:absolute;right:14px;top:14px;width:min(28vw,142px);aspect-ratio:3/4;object-fit:cover;background:#151515;border:1px solid rgba(255,255,255,.28);border-radius:18px;box-shadow:0 8px 25px rgba(0,0,0,.4);display:none;z-index:1}
      .rdc-local.visible{display:block}
      .rdc-controls{z-index:2;width:100%;display:flex;align-items:center;justify-content:center;gap:17px;padding:16px 18px calc(26px + env(safe-area-inset-bottom))}
      .rdc-control{width:58px;height:58px;display:flex;align-items:center;justify-content:center;border-radius:50%;background:rgba(255,255,255,.11);border:1px solid rgba(255,255,255,.1);color:#fff;transition:transform .15s,background .15s}
      .rdc-control:active{transform:scale(.94)}
      .rdc-control svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
      .rdc-control.on{background:#a68b36;color:#090909}
      .rdc-control.end{width:66px;height:66px;background:#e54445;color:white;transform:rotate(135deg);box-shadow:0 8px 25px rgba(229,68,69,.3)}
      .rdc-control.end:active{transform:rotate(135deg) scale(.94)}
      .rdc-control.accept{width:72px;height:72px;background:#1ca76b;color:white;transform:rotate(135deg);box-shadow:0 8px 25px rgba(28,167,107,.28);animation:rdcAccept 1.4s ease-in-out infinite}.rdc-panel.incoming .rdc-control.accept:after{content:'Atender';position:absolute;transform:rotate(-135deg) translate(0,47px);font-size:10px;font-weight:800;white-space:nowrap}@keyframes rdcAccept{50%{box-shadow:0 0 0 9px rgba(28,167,107,.12),0 8px 25px rgba(28,167,107,.28)}}
      .rdc-control.accept:active{transform:rotate(135deg) scale(.94)}
      .rdc-control.decline{background:#e54445}.rdc-panel.incoming .rdc-control.decline:after{content:'Recusar';position:absolute;transform:rotate(-135deg) translate(0,47px);font-size:10px;font-weight:800;white-space:nowrap}
      .rdc-control[hidden]{display:none}
      .rdc-controls .rdc-spacer{width:12px}
      @media(max-width:480px){#rdcLayer{padding:0}.rdc-panel{width:100%;height:100%;min-height:440px;border:0;border-radius:0}.rdc-top{padding-top:calc(28px + env(safe-area-inset-top))}.rdc-stage{inset:125px 0 125px}.rdc-controls{padding-bottom:calc(30px + env(safe-area-inset-bottom))}}
      /* Layout de referência: telefone 3W preto/dourado */
      #rdcLayer{background:radial-gradient(ellipse at 50% 12%,rgba(212,175,55,.24),transparent 42%),rgba(0,0,0,.96)}
      .rdc-panel{width:min(100%,430px);height:min(92vh,790px);min-height:600px;border:1.5px solid rgba(212,175,55,.72);border-radius:42px;background:linear-gradient(180deg,#080806 0%,#050505 66%,#0b0a06 100%);box-shadow:0 0 0 1px rgba(255,220,107,.12),0 0 50px rgba(212,175,55,.16),0 28px 100px rgba(0,0,0,.75)}
      .rdc-top{padding:27px 20px 8px}.rdc-label{font-size:10px;letter-spacing:.22em;color:#d8b94d}.rdc-label:before{display:none}.rdc-name{margin-top:26px;font-family:'Fraunces',Georgia,serif;font-size:27px;letter-spacing:.01em}.rdc-state{margin-top:6px;color:#d9d0b4;font-size:13px}.rdc-stage{inset:145px 0 155px}.rdc-avatar{width:168px;height:168px;font-size:58px;background:linear-gradient(145deg,#f3dfa0,#c49a2d 64%,#6b5012);box-shadow:0 0 0 8px #050505,0 0 0 10px rgba(212,175,55,.55),0 0 0 25px rgba(212,175,55,.1),0 0 70px rgba(212,175,55,.25)}
      .rdc-panel.incoming .rdc-avatar:before,.rdc-panel.incoming .rdc-avatar:after{inset:-24px;border-color:rgba(241,215,122,.46)}
      .rdc-controls{gap:22px;padding:16px 18px 30px}.rdc-control{position:relative;width:54px;height:54px;background:#242321;border-color:rgba(255,255,255,.06);color:#fff}.rdc-control:after{position:absolute;top:62px;left:50%;transform:translateX(-50%);font-size:10px;font-weight:600;white-space:nowrap;color:#d8d2c2;content:''}.rdc-control#rdcMute:after{content:'Silenciar'}.rdc-control#rdcSpeaker:after{content:'Viva-voz'}.rdc-control#rdcCamera:after{content:'Câmara'}.rdc-control#rdcEnd:after{content:'Encerrar'}.rdc-control#rdcMute.on,.rdc-control#rdcSpeaker.on{background:#d4af37;color:#090806}.rdc-control.end{width:62px;height:62px;background:#d9363e;transform:rotate(135deg)}.rdc-control.end:after{transform:translateX(-50%) rotate(-135deg);top:70px;color:#fff}.rdc-control.accept{width:62px;height:62px}.rdc-panel.incoming .rdc-control.accept:after,.rdc-panel.incoming .rdc-control.decline:after{top:70px}.rdc-control svg{width:21px;height:21px}.rdc-remote{border-radius:34px}.rdc-local{border-radius:18px}
      @media(max-width:480px){#rdcLayer{padding:0}.rdc-panel{width:100%;height:100%;min-height:600px;border-radius:0;border:0}.rdc-top{padding-top:calc(28px + env(safe-area-inset-top))}.rdc-stage{inset:145px 0 155px}.rdc-controls{padding-bottom:calc(34px + env(safe-area-inset-bottom))}}
      @media(min-width:700px){.rdc-panel{height:min(86vh,820px)}}
    `;
    document.head.appendChild(style);
  }

  function makeButton(id, label, icon, cls) {
    const b = document.createElement('button');
    b.type = 'button'; b.id = id; b.className = 'rdc-control ' + (cls || '');
    b.setAttribute('aria-label', label); b.title = label; b.innerHTML = icon;
    return b;
  }

  function ensureUi() {
    if (ui) return;
    addStyle();
    const layer = document.createElement('div');
    layer.id = 'rdcLayer'; layer.hidden = true;
    layer.setAttribute('role', 'dialog'); layer.setAttribute('aria-modal', 'true'); layer.setAttribute('aria-label', 'Chamada 3W');
    const panel = document.createElement('div'); panel.className = 'rdc-panel';
    panel.innerHTML = '<div class="rdc-top"><div class="rdc-label">3W · chamada encriptada por WebRTC</div><div class="rdc-name" id="rdcName">Chamada</div><div class="rdc-state" id="rdcState">A preparar…</div></div><div class="rdc-stage"><div class="rdc-avatar" id="rdcAvatar">3W</div><video class="rdc-remote" id="rdcRemote" autoplay playsinline></video><video class="rdc-local" id="rdcLocal" autoplay playsinline muted></video><audio id="rdcAudio" autoplay></audio></div><div class="rdc-controls" id="rdcControls"></div>';
    layer.appendChild(panel); document.body.appendChild(layer);
    const controls = byId('rdcControls');
    const mute = makeButton('rdcMute', 'Silenciar microfone', svg.mic, '');
    const camera = makeButton('rdcCamera', 'Desligar câmara', svg.camera, '');
    const speaker = makeButton('rdcSpeaker', 'Viva-voz', svg.speaker, '');
    const accept = makeButton('rdcAccept', 'Atender chamada', svg.accept, 'accept');
    const decline = makeButton('rdcDecline', 'Recusar chamada', svg.end, 'decline');
    const end = makeButton('rdcEnd', 'Terminar chamada', svg.end, 'end');
    controls.append(mute, speaker, camera, accept, decline, end);
    ui = { layer, panel, name:byId('rdcName'), state:byId('rdcState'), avatar:byId('rdcAvatar'), remote:byId('rdcRemote'), local:byId('rdcLocal'), audio:byId('rdcAudio'), mute, speaker, camera, accept, decline, end };
    mute.addEventListener('click', toggleMute);
    speaker.addEventListener('click', toggleSpeaker);
    camera.addEventListener('click', toggleCamera);
    accept.addEventListener('click', acceptCall);
    decline.addEventListener('click', () => finish('rejected'));
    end.addEventListener('click', endCall);
  }

  function inform(text, ms) { try { if (typeof aviso === 'function') aviso(text, ms); } catch (_) {} }
  function stopRingtone() {
    if (!ringAudio) return;
    try { clearInterval(ringAudio.timer); ringAudio.nodes.forEach(n => { try { n.stop(); } catch (_) {} }); ringAudio.ctx.close(); } catch (_) {}
    ringAudio = null;
  }
  function startRingtone() {
    stopRingtone();
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const nodes = [];
      const ringBurst = (at, length = .42) => {
        const mix = ctx.createGain(); mix.gain.value = .0001; mix.connect(ctx.destination);
        [440, 480].forEach(freq => {
          const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = freq;
          osc.connect(mix); osc.start(at); osc.stop(at + length + .04); nodes.push(osc);
        });
        mix.gain.exponentialRampToValueAtTime(.13, at + .025);
        mix.gain.exponentialRampToValueAtTime(.0001, at + length);
      };
      const ring = () => {
        const at = ctx.currentTime + .02;
        ringBurst(at, .42); ringBurst(at + .62, .42);
      };
      ring();
      const timer = setInterval(ring, 3000);
      ringAudio = {ctx, nodes, timer};
      ctx.resume().catch(() => {});
    } catch (_) {}
  }
  function me() { try { return getMe && getMe(); } catch (_) { return null; } }
  function show(c) {
    ensureUi();
    const isIncoming = c.role === 'receiver' && c.status === 'ringing';
    const connected = c.status === 'accepted';
    ui.layer.hidden = false;
    ui.panel.classList.toggle('incoming', isIncoming);
    ui.name.textContent = c.peerName || 'Utilizador 3W';
    ui.avatar.textContent = (c.peerName || '3W').trim().charAt(0).toUpperCase() || '3W';
    ui.avatar.style.display = 'flex';
    ui.remote.classList.remove('visible');
    ui.local.classList.remove('visible');
    ui.remote.srcObject = null; ui.local.srcObject = null; ui.audio.srcObject = null;
    ui.state.textContent = isIncoming ? `Chamada de ${c.media === 'video' ? 'vídeo' : 'voz'} recebida` : connected ? 'Ligada' : `A chamar por ${c.media === 'video' ? 'vídeo' : 'voz'}…`;
    ui.accept.hidden = !isIncoming; ui.decline.hidden = !isIncoming;
    ui.end.hidden = isIncoming;
    ui.mute.hidden = !connected;
    ui.speaker.hidden = !connected;
    ui.camera.hidden = !connected || c.media !== 'video';
    ui.mute.classList.toggle('on', !!c.muted);
    ui.camera.classList.toggle('on', !!c.cameraOff);
    if (c.media === 'voice') ui.camera.hidden = true;
  }

  function setState(text) { if (ui) ui.state.textContent = text; }
  function timeLabel() {
    if (!active || !active.acceptedAt) return 'Ligada';
    const sec = Math.max(0, Math.floor((Date.now() - active.acceptedAt) / 1000));
    return `Ligada · ${String(Math.floor(sec / 60)).padStart(2,'0')}:${String(sec % 60).padStart(2,'0')}`;
  }
  function renderConnected() {
    if (!active || !ui) return;
    active.status = 'accepted';
    ui.accept.hidden = true; ui.decline.hidden = true; ui.end.hidden = false;
    ui.mute.hidden = false; ui.speaker.hidden = false; ui.camera.hidden = active.media !== 'video';
    ui.state.textContent = timeLabel();
    if (!active.clock) active.clock = setInterval(() => { if (active && active.status === 'accepted') ui.state.textContent = timeLabel(); }, 1000);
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
        ui.avatar.style.display = c.media === 'video' ? 'none' : 'flex';
        if (c.media === 'video') { ui.remote.srcObject = c.remoteStream; ui.remote.classList.add('visible'); ui.audio.srcObject = null; }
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
      ui.remote.classList.remove('visible'); ui.local.classList.remove('visible');
    }
    if (callChannel && sb) { const ch = callChannel; callChannel = null; try { await sb.removeChannel(ch); } catch (_) {} }
  }

  function init(options) {
    if (started || !options || !options.supabase) return;
    started = true; sb = options.supabase; getMe = options.getMe; getPeer = options.getPeer; aviso = options.aviso; onCallLogged = options.onCallLogged;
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
