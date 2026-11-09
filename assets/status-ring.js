/* status-ring.js — anel dividido em segmentos (um por status), como no WhatsApp.
   Segmentos por ver ficam dourados; os já vistos ficam cinzentos. */
(function(){
  function svg(size, vistos){
    // vistos: array de booleanos, um por status (true = já visto)
    var n = Math.max(1, vistos.length), sw = 2.6, r = size/2 - sw/2 - .4, C = 2*Math.PI*r;
    var gap = n > 1 ? Math.min(C/n*0.35, 7) : 0, seg = C/n - gap, out = '';
    for(var i=0;i<n;i++){
      var cor = vistos[i] ? '#4A4536' : '#D4AF37';
      out += '<circle cx="'+size/2+'" cy="'+size/2+'" r="'+r.toFixed(2)+'" fill="none" stroke="'+cor+'" stroke-width="'+sw+'" stroke-linecap="round"'+
             ' stroke-dasharray="'+seg.toFixed(2)+' '+(C-seg).toFixed(2)+'" stroke-dashoffset="'+(-(i*C/n) - gap/2).toFixed(2)+'"/>';
    }
    return '<svg class="sr-svg" width="'+size+'" height="'+size+'" viewBox="0 0 '+size+' '+size+'" style="transform:rotate(-90deg)">'+out+'</svg>';
  }
  // Avatar com anel. inner = HTML do avatar (img ou letra)
  function avatar(size, vistos, inner, extraHTML){
    var pad = 5;
    return '<span class="sr" style="position:relative;display:inline-block;flex-shrink:0;width:'+size+'px;height:'+size+'px">'+
      (vistos && vistos.length ? svg(size, vistos) : '')+
      '<span class="av sr-av" style="position:absolute;inset:'+pad+'px;width:auto;height:auto">'+inner+'</span>'+(extraHTML||'')+'</span>';
  }
  function vistosSet(){ try{ return new Set(JSON.parse(localStorage.getItem('st_seen')||'[]')); }catch(e){ return new Set(); } }
  function silenciados(){ try{ return new Set(JSON.parse(localStorage.getItem('st_mute')||'[]')); }catch(e){ return new Set(); } }
  // Hora ao estilo do WhatsApp
  function quando(d){
    var t = new Date(d), s = (Date.now() - t) / 1000;
    if(s < 60) return 'Agora mesmo';
    if(s < 3600){ var m = Math.floor(s/60); return 'Há ' + m + (m === 1 ? ' minuto' : ' minutos'); }
    var h = t.toLocaleTimeString('pt-PT', { hour:'2-digit', minute:'2-digit' });
    var hoje = new Date(); if(t.toDateString() === hoje.toDateString()) return 'Hoje, ' + h;
    return 'Ontem, ' + h;
  }
  window.StatusRing = { svg: svg, avatar: avatar, vistos: vistosSet, silenciados: silenciados, quando: quando };
})();
