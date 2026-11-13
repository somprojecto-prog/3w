/* 3W — conduta da comunidade (lado do telemóvel/navegador)
   Denúncias, avisos de conduta, aviso de conta suspensa e mensagens de erro claras.
   A proteção a sério está no servidor: supabase/seguranca.sql — isto só mostra e envia. */
(function(){
  'use strict';
  var MOTIVOS = {
    product: ['Produto proibido ou ilegal', 'Suspeita de burla / golpe', 'Produto falsificado (réplica)', 'Preço ou descrição enganosa', 'Conteúdo impróprio', 'Outro'],
    video:   ['Conteúdo impróprio ou sexual', 'Violência ou ameaças', 'Produto ilegal ou perigoso', 'Burla ou spam', 'Assédio ou ódio', 'Outro'],
    user:    ['Tentativa de burla / golpe', 'Pede pagamento fora do 3W', 'Assédio ou ofensas', 'Perfil falso', 'Vende coisas ilícitas', 'Outro'],
    review:  ['Ofensivo ou ódio', 'Spam ou falso', 'Mostra dados pessoais', 'Outro']
  };

  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }

  // Traduz os erros do servidor para frases claras
  function msg(err){
    var t = String((err && (err.message || err.details)) || err || '');
    if(/CONTA_SUSPENSA/.test(t)) return 'A tua conta está suspensa por violar as regras da comunidade.';
    if(/LIMITE:/.test(t)) return 'Estás a fazer isto depressa demais. Tenta daqui a pouco.';
    if(/MENSAGEM_BLOQUEADA/.test(t)) return 'Esta mensagem viola as regras da comunidade. Paga sempre pelo 3W e trata os outros com respeito.';
    var m = t.match(/(?:^|\s)[A-Z_]{4,}:\s*([^\n]+)/);
    if(m) return m[1].replace(/\.\s*$/, '') + '.';
    if(/row-level|policy|permission/i.test(t)) return 'Sem permissão para fazer isto.';
    return 'Não foi possível concluir. Tenta outra vez.';
  }

  function css(){
    if(document.getElementById('cd-css')) return;
    var s = document.createElement('style'); s.id = 'cd-css';
    s.textContent =
      '.cd-ov{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.72);display:flex;align-items:flex-end;justify-content:center}' +
      '.cd-sheet{width:100%;max-width:520px;max-height:88vh;overflow:auto;background:#0f0f0f;border:1px solid #3a2f12;border-bottom:0;border-radius:22px 22px 0 0;padding:20px 18px calc(20px + env(safe-area-inset-bottom));color:#F5F1E6;font-family:Inter,system-ui,sans-serif}' +
      '.cd-sheet h3{margin:0 0 4px;font-family:Fraunces,Georgia,serif;font-size:21px}' +
      '.cd-sheet p{margin:0 0 14px;font-size:14px;line-height:1.45;color:#b9b2a0}' +
      '.cd-opt{display:flex;align-items:center;gap:10px;padding:12px 13px;margin-bottom:8px;border:1px solid #2a2a2a;border-radius:12px;font-size:15px;cursor:pointer}' +
      '.cd-opt input{accent-color:#D4AF37;width:18px;height:18px}' +
      '.cd-opt.on{border-color:#D4AF37;background:#17140a}' +
      '.cd-sheet textarea{width:100%;min-height:70px;margin:4px 0 12px;background:#0b0b0b;border:1px solid #2a2a2a;border-radius:12px;color:#F5F1E6;font:inherit;font-size:16px;padding:11px 12px;resize:none;outline:none}' +
      '.cd-row{display:flex;gap:10px}' +
      '.cd-btn{flex:1;height:46px;border-radius:12px;border:1px solid #3a2f12;background:#171717;color:#F5F1E6;font:inherit;font-weight:700;font-size:15px;cursor:pointer}' +
      '.cd-btn.go{background:linear-gradient(135deg,#F1D77A,#D4AF37 55%,#B8932A);color:#000;border-color:transparent}' +
      '.cd-btn:disabled{opacity:.55}' +
      '.cd-note{margin-top:10px;font-size:12.5px;color:#8f8a7c;text-align:center}' +
      '.cd-note a{color:#F1D77A}' +
      '.cd-ban{position:relative;z-index:9999;padding:12px 16px;font:600 14px/1.4 Inter,system-ui,sans-serif;display:flex;gap:12px;align-items:flex-start}' +
      '.cd-ban.warn{background:#2a2108;color:#F1D77A;border-bottom:1px solid #5a4614}' +
      '.cd-ban.bad{background:#2a0e0e;color:#ffb4b4;border-bottom:1px solid #6a2020}' +
      '.cd-ban span{flex:1}.cd-ban a{color:inherit;text-decoration:underline}' +
      '.cd-ban button{flex:0 0 auto;border:1px solid currentColor;background:transparent;color:inherit;border-radius:9px;padding:5px 10px;font:700 12.5px Inter,sans-serif;cursor:pointer}' +
      '.cd-full{position:fixed;inset:0;z-index:100001;background:#000;color:#F5F1E6;display:flex;align-items:center;justify-content:center;padding:28px;text-align:center;font-family:Inter,system-ui,sans-serif}' +
      '.cd-full div{max-width:420px}.cd-full h2{font-family:Fraunces,Georgia,serif;font-size:26px;margin:10px 0}.cd-full p{color:#b9b2a0;line-height:1.5}';
    document.head.appendChild(s);
  }

  function toast(t){
    try{ if(window.RD && RD.showToast){ RD.showToast(t); return; } }catch(e){}
    alert(t);
  }

  // Denunciar produto, vídeo, perfil ou comentário
  async function denunciar(sb, opts){
    css();
    var type = opts.type, id = String(opts.id);
    var ses = (await sb.auth.getSession()).data.session;
    if(!ses){ location.href = 'conta.html?next=' + encodeURIComponent((location.pathname.split('/').pop() || 'index.html') + location.search); return; }
    var motivos = MOTIVOS[type] || MOTIVOS.product, escolhido = '';
    var ov = document.createElement('div'); ov.className = 'cd-ov';
    ov.innerHTML = '<div class="cd-sheet" role="dialog" aria-modal="true">' +
      '<h3>Denunciar' + (opts.titulo ? ' — ' + esc(opts.titulo) : '') + '</h3>' +
      '<p>Diz-nos o que se passa. A denúncia é anónima para a outra pessoa e a nossa equipa analisa.</p>' +
      motivos.map(function(m, i){ return '<label class="cd-opt"><input type="radio" name="cdm" value="' + i + '"> ' + esc(m) + '</label>'; }).join('') +
      '<textarea id="cdDet" maxlength="500" placeholder="Mais detalhes (opcional)"></textarea>' +
      '<div class="cd-row"><button class="cd-btn" id="cdNo" type="button">Cancelar</button><button class="cd-btn go" id="cdOk" type="button" disabled>Enviar denúncia</button></div>' +
      '<div class="cd-note">Lê as <a href="regras.html">Regras da comunidade</a>. Denúncias falsas repetidas podem levar a avisos.</div></div>';
    document.body.appendChild(ov);
    var ok = ov.querySelector('#cdOk');
    function fechar(){ ov.remove(); }
    ov.addEventListener('click', function(e){ if(e.target === ov) fechar(); });
    ov.querySelector('#cdNo').onclick = fechar;
    ov.querySelectorAll('input[name=cdm]').forEach(function(r){
      r.addEventListener('change', function(){
        escolhido = motivos[Number(r.value)]; ok.disabled = false;
        ov.querySelectorAll('.cd-opt').forEach(function(o){ o.classList.toggle('on', o.contains(r) && r.checked); });
      });
    });
    ok.onclick = async function(){
      ok.disabled = true; ok.textContent = 'A enviar…';
      var r = await sb.from('reports').insert({ reporter_id: ses.user.id, target_type: type, target_id: id, reason: escolhido, details: ov.querySelector('#cdDet').value.trim() || null });
      fechar();
      if(r.error){
        if(/duplicate|23505|unique/i.test((r.error.message || '') + (r.error.code || ''))) toast('Já denunciaste isto. Obrigado — vamos analisar.');
        else if(/relation|reports|schema/i.test(r.error.message || '')) toast('As denúncias ainda não estão ativas (falta correr supabase/seguranca.sql).');
        else toast(msg(r.error));
        return;
      }
      toast('Denúncia enviada. Obrigado por ajudar a manter o mercado seguro.');
    };
  }

  // Avisos de conduta e estado da conta (mostra faixa no topo da página)
  async function iniciar(sb){
    try{
      window.__cdSb = sb;
      var ses = (await sb.auth.getSession()).data.session; if(!ses) return;
      css();
      var st = await sb.rpc('my_account_status');
      var s = st && st.data;
      if(s && s.banned){
        var f = document.createElement('div'); f.className = 'cd-full';
        f.innerHTML = '<div><div style="font-size:48px">🚫</div><h2>Conta banida</h2><p>' + esc(s.reason || 'Violação das regras da comunidade') + '.</p><p>Se achas que foi um engano, fala connosco em <a style="color:#F1D77A" href="contactos.html">Contactos</a>.</p><button class="cd-btn" id="cdOut" style="max-width:240px">Terminar sessão</button></div>';
        document.body.appendChild(f);
        document.getElementById('cdOut').onclick = async function(){ try{ await Promise.race([ sb.auth.signOut({ scope:'local' }), new Promise(function(r){ setTimeout(r,2500); }) ]); }catch(e){} try{ Object.keys(localStorage).forEach(function(k){ if(k.indexOf('sb-')===0 && k.indexOf('-auth-token')>-1) localStorage.removeItem(k); }); }catch(e){} location.href = 'index.html'; };
        return;
      }
      if(s && s.suspended_until && new Date(s.suspended_until) > new Date()){
        var d = new Date(s.suspended_until).toLocaleDateString('pt-PT');
        faixa('bad', 'Conta suspensa até ' + d + ' por violar as regras. Não podes publicar, comentar, escrever nem comprar. <a href="regras.html">Ver regras</a>');
      }
      var n = await sb.from('account_notices').select('id,kind,message').is('read_at', null).order('created_at', { ascending: false }).limit(30);
      var suspenso = !!(s && s.suspended_until && new Date(s.suspended_until) > new Date());
      var jaLidos = lidosLocal();
      var grupos = {}, ordem = [];
      (n.data || []).forEach(function(x){
        // conta já reativada pelo manager: avisos antigos de banimento/suspensão deixam de aparecer
        var eBan = /^(banimento|ban|banido)$/i.test(x.kind || '') || /conta foi banida/i.test(x.message || '');
        if(s && !s.banned && (eBan || (x.kind === 'suspensao' && !suspenso))){
          marcarLidos([x.id]);
          return;
        }
        // já carregou em "Entendi" neste aparelho: não volta a aparecer
        if(jaLidos.indexOf(x.id) >= 0){ marcarLidos([x.id]); return; }
        // avisos iguais ficam agrupados: aparece só uma faixa
        var chave = (x.kind || '') + '|' + (x.message || '');
        if(!grupos[chave]){ grupos[chave] = { kind: x.kind, message: x.message, ids: [] }; ordem.push(chave); }
        grupos[chave].ids.push(x.id);
      });
      ordem.forEach(function(chave){
        var g = grupos[chave];
        faixa(g.kind === 'aviso' || g.kind === 'suspensao' || g.kind === 'banimento' ? 'bad' : 'warn', esc(g.message) + ' <a href="regras.html">Regras</a>', function(){
          guardarLidosLocal(g.ids);
          marcarLidos(g.ids);
        });
      });
    }catch(e){}
  }
  // Marca avisos como lidos na base de dados (se falhar, o aparelho lembra-se na mesma)
  function marcarLidos(ids){
    try{
      var sb = window.__cdSb || null;
      if(!sb || !ids || !ids.length) return;
      sb.from('account_notices').update({ read_at: new Date().toISOString() }).in('id', ids).then(function(){}, function(){});
    }catch(e){}
  }
  function lidosLocal(){ try{ return JSON.parse(localStorage.getItem('cd_avisos_lidos') || '[]'); }catch(e){ return []; } }
  function guardarLidosLocal(ids){
    try{
      var l = lidosLocal();
      ids.forEach(function(i){ if(l.indexOf(i) < 0) l.push(i); });
      localStorage.setItem('cd_avisos_lidos', JSON.stringify(l.slice(-300)));
    }catch(e){}
  }
  function faixa(tipo, html, aoFechar){
    var b = document.createElement('div'); b.className = 'cd-ban ' + tipo;
    b.innerHTML = '<span>' + html + '</span>' + (aoFechar ? '<button type="button">Entendi</button>' : '');
    if(aoFechar) b.querySelector('button').onclick = function(){ b.remove(); aoFechar(); };
    document.body.insertBefore(b, document.body.firstChild);
  }

  // Pergunta ao servidor se um texto é permitido (a lista de palavras vive na base de dados)
  async function triagem(sb, texto, chat){
    try{
      var r = await sb.rpc('screen_text', { p_text: texto || '', p_chat: !!chat });
      return r.error ? null : r.data;
    }catch(e){ return null; }
  }

  window.Conduta = { denunciar: denunciar, iniciar: iniciar, triagem: triagem, msg: msg, esc: esc };
})();
