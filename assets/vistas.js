/* vistas.js — visualizações reais dos vídeos.
   Cada pessoa (conta ou aparelho) conta UMA vez por vídeo, só depois de o ver
   a tocar pelo menos 2 segundos. O dono do vídeo não conta para si próprio.
   O número que aparece é o total devolvido pela base de dados. */
(function(){
  var CK = 'rd_viewer_id';
  function aparelho(){
    try{
      var id = localStorage.getItem(CK);
      if(!id || !/^[A-Za-z0-9-]{16,64}$/.test(id)){
        id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
           : (Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)).slice(0, 40);
        localStorage.setItem(CK, id);
      }
      return id;
    }catch(e){ return null; }
  }
  var feitos = {};
  // kind: 'v' (vídeo) ou 'p' (vídeo de produto). Devolve o total real ou null.
  function registar(sb, kind, id){
    var k = kind + ':' + id;
    if(feitos[k]) return feitos[k];
    var fn = kind === 'v' ? 'increment_video_views' : 'increment_product_views';
    feitos[k] = sb.rpc(fn, { p_id:String(id), p_viewer:aparelho() }).then(function(r){
      if(r && !r.error && r.data != null && !isNaN(Number(r.data))) return Number(r.data);
      return null;
    }, function(){ return null; });
    return feitos[k];
  }
  window.Vistas = { registar:registar, aparelho:aparelho };
})();
