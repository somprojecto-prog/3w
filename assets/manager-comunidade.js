/* ===========================================================
   3W — Painel: Comunidade & entretenimento
   Vendedores, Vídeos e Status (24 h). Usa o cliente `supabase`,
   `modoDemo` e `showToast` definidos em manager/dashboard.html.
   =========================================================== */
(function(){
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const fmtN = (n) => Number(n || 0).toLocaleString('pt-PT');
  const fmtData = (d) => d ? new Date(d).toLocaleString('pt-PT', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }) : '—';
  const pronto = () => typeof supabase !== 'undefined' && supabase && !(typeof modoDemo !== 'undefined' && modoDemo);
  const toast = (m) => (typeof showToast === 'function' ? showToast(m) : alert(m));
  const vazio = (cols, msg) => `<tr><td colspan="${cols}"><div class="empty-state">${msg}</div></td></tr>`;
  const pill = (txt, ok) => `<span class="status-pill ${ok ? 'confirmado' : 'cancelado'}">${txt}</span>`;
  const erroMsg = (e) => String((e && e.message) || e || 'erro').replace(/^[A-Z_]+:\s*/, '');

  async function nomesPorUtilizador(ids){
    const mapa = {};
    if(!ids.length) return mapa;
    const r = await supabase.from('customers').select('auth_user_id,username,full_name').in('auth_user_id', ids);
    (r.data || []).forEach((c) => { mapa[c.auth_user_id] = c; });
    return mapa;
  }

  /* ---------------- VENDEDORES ---------------- */
  window.comVendedores = async function(){
    const tb = $('comVendTable'); if(!tb) return;
    const head = tb.rows[0].outerHTML;
    if(!pronto()){ tb.innerHTML = head + vazio(5, 'Inicia sessão para ver os vendedores.'); return; }
    tb.innerHTML = head + vazio(5, 'A carregar…');
    const r = await supabase.from('products').select('id,seller_id,active,moderation_status').not('seller_id', 'is', null).limit(5000);
    if(r.error){ tb.innerHTML = head + vazio(5, 'Não foi possível carregar: ' + esc(erroMsg(r.error))); return; }
    const porVendedor = {};
    (r.data || []).forEach((p) => {
      const v = porVendedor[p.seller_id] || (porVendedor[p.seller_id] = { total:0, ativos:0, analise:0 });
      v.total++; if(p.active) v.ativos++; if(p.moderation_status === 'pending') v.analise++;
    });
    const ids = Object.keys(porVendedor);
    const nomes = await nomesPorUtilizador(ids);
    const totalProd = (r.data || []).length;
    const k = $('comVendKpi');
    if(k) k.innerHTML = [
      ['🧑‍💼 Vendedores', ids.length],
      ['📦 Produtos da comunidade', totalProd],
      ['🕵️ Em análise', (r.data || []).filter((p) => p.moderation_status === 'pending').length],
    ].map(([l, v]) => `<div class="kpi-card"><div class="kpi-label">${l}</div><div class="kpi-value">${fmtN(v)}</div></div>`).join('');
    if(!ids.length){ tb.innerHTML = head + vazio(5, 'Ainda nenhum vendedor da comunidade publicou produtos.'); return; }
    ids.sort((a, b) => porVendedor[b].total - porVendedor[a].total);
    tb.innerHTML = head + ids.map((id) => {
      const c = nomes[id] || {}, v = porVendedor[id];
      const user = c.username ? '@' + c.username : '—';
      const link = c.username ? `<a href="../mercado/perfil.html?u=${encodeURIComponent(c.username)}" target="_blank" rel="noopener">abrir perfil</a>` : '';
      return `<tr><td><b>${esc(user)}</b><br><small style="color:var(--text-soft)">${esc(c.full_name || '')}</small></td><td>${fmtN(v.total)}</td><td>${fmtN(v.ativos)}</td><td>${v.analise ? pill(fmtN(v.analise), false) : '0'}</td><td class="row-actions">${link}</td></tr>`;
    }).join('');
  };

  /* ---------------- VÍDEOS ---------------- */
  let filtroVideos = 'todos';
  window.comVideosFiltro = function(f, el){
    filtroVideos = f;
    document.querySelectorAll('#mgr-videos .chip').forEach((c) => c.classList.toggle('active', c === el));
    window.comVideos();
  };
  window.comVideos = async function(){
    const tb = $('comVidTable'); if(!tb) return;
    const head = tb.rows[0].outerHTML;
    if(!pronto()){ tb.innerHTML = head + vazio(7, 'Inicia sessão para ver os vídeos.'); return; }
    tb.innerHTML = head + vazio(7, 'A carregar…');
    let q = supabase.from('videos').select('id,user_id,video_url,poster_url,caption,seller_username,views,likes,hidden,created_at').order('created_at', { ascending:false }).limit(200);
    if(filtroVideos === 'visiveis') q = q.or('hidden.is.null,hidden.eq.false');
    if(filtroVideos === 'escondidos') q = q.eq('hidden', true);
    const r = await q;
    if(r.error){ tb.innerHTML = head + vazio(7, 'Não foi possível carregar: ' + esc(erroMsg(r.error))); return; }
    const lista = r.data || [];
    if(!lista.length){ tb.innerHTML = head + vazio(7, 'Sem vídeos aqui.'); return; }
    tb.innerHTML = head + lista.map((v) => {
      const capa = v.poster_url ? `<img class="thumb" src="${esc(v.poster_url)}" alt="">` : `<span class="thumb"></span>`;
      const autor = v.seller_username ? '@' + v.seller_username : '3W Oficial';
      return `<tr><td>${capa}</td><td><a href="../mercado/videos.html?v=${encodeURIComponent(v.id)}" target="_blank" rel="noopener">${esc((v.caption || 'Sem legenda').slice(0, 60))}</a><br><small style="color:var(--text-soft)">${fmtData(v.created_at)}</small></td><td>${esc(autor)}</td><td>${fmtN(v.views)}</td><td>${fmtN(v.likes)}</td><td>${v.hidden ? pill('Escondido', false) : pill('Visível', true)}</td><td class="row-actions"><button onclick="comVideoEsconder('${v.id}', ${!v.hidden})">${v.hidden ? 'Mostrar' : 'Esconder'}</button><button class="danger" onclick="comVideoApagar('${v.id}')">Apagar</button></td></tr>`;
    }).join('');
  };
  window.comVideoEsconder = async function(id, esconder){
    const r = await supabase.from('videos').update({ hidden: esconder }).eq('id', id).select('id');
    if(r.error || !(r.data || []).length){ toast('Não foi possível ' + (esconder ? 'esconder' : 'mostrar') + ' o vídeo' + (r.error ? ': ' + erroMsg(r.error) : ' (sem permissão).')); return; }
    toast(esconder ? 'Vídeo escondido do feed.' : 'Vídeo visível outra vez.');
    window.comVideos();
  };
  window.comVideoApagar = async function(id){
    if(!confirm('Apagar este vídeo? Esta ação não pode ser desfeita.')) return;
    const r = await supabase.from('videos').delete().eq('id', id).select('id');
    if(r.error || !(r.data || []).length){ toast('Não foi possível apagar o vídeo' + (r.error ? ': ' + erroMsg(r.error) : ' (sem permissão). Usa "Esconder".')); return; }
    toast('Vídeo apagado.');
    window.comVideos();
  };

  /* ---------------- STATUS ---------------- */
  window.comStatus = async function(){
    const tb = $('comStTable'); if(!tb) return;
    const head = tb.rows[0].outerHTML;
    if(!pronto()){ tb.innerHTML = head + vazio(6, 'Inicia sessão para ver os status.'); return; }
    tb.innerHTML = head + vazio(6, 'A carregar…');
    const r = await supabase.from('statuses').select('*').gt('expires_at', new Date().toISOString()).order('created_at', { ascending:false }).limit(300);
    if(r.error){ tb.innerHTML = head + vazio(6, 'Não foi possível carregar: ' + esc(erroMsg(r.error))); return; }
    const lista = r.data || [];
    if(!lista.length){ tb.innerHTML = head + vazio(6, 'Não há status ativos agora (ou só são visíveis para os seguidores de cada pessoa).'); return; }
    const nomes = await nomesPorUtilizador([...new Set(lista.map((s) => s.user_id).filter(Boolean))]);
    tb.innerHTML = head + lista.map((s) => {
      const c = nomes[s.user_id] || {};
      const media = s.media_url ? (s.kind === 'video' ? `<span class="thumb"></span>` : `<img class="thumb" src="${esc(s.media_url)}" alt="">`) : `<span class="thumb"></span>`;
      const tipo = { text:'Texto', image:'Foto', photo:'Foto', video:'Vídeo', product:'Produto' }[s.kind] || 'Status';
      return `<tr><td>${media}</td><td><b>${tipo}</b><br><small style="color:var(--text-soft)">${esc((s.body || '').slice(0, 70))}</small></td><td>${esc(c.username ? '@' + c.username : '—')}</td><td>${fmtData(s.created_at)}</td><td>${fmtData(s.expires_at)}</td><td class="row-actions"><button class="danger" onclick="comStatusApagar('${s.id}')">Apagar</button></td></tr>`;
    }).join('');
  };
  window.comStatusApagar = async function(id){
    if(!confirm('Apagar este status?')) return;
    const r = await supabase.from('statuses').delete().eq('id', id).select('id');
    if(r.error || !(r.data || []).length){ toast('Não foi possível apagar o status' + (r.error ? ': ' + erroMsg(r.error) : ' (sem permissão).')); return; }
    toast('Status apagado.');
    window.comStatus();
  };
})();
