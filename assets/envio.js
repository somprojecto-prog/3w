/* Envio de vídeos/status para o Supabase Storage, com barra de progresso e cancelamento.
   Uso:
     const url = await Envio.enviar(sb, 'videos', `${ME}/abc.mp4`, blob, 'video/mp4', p => ..., ctl, onRetry);
     Envio.apagar(sb, [url1, url2]);
   ctl = objeto onde guardamos o pedido ativo (ctl.xhr) para poderes cancelar com ctl.xhr.abort(). */
(function(){
  function partes(u){
    const m = String(u || '').match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+?)(\?|$)/);
    return m ? { bucket:m[1], path:decodeURIComponent(m[2]) } : null;
  }

  async function sessao(sb){
    const { data:{ session } } = await sb.auth.getSession();
    if(!session) throw new Error('A tua sessão terminou. Entra outra vez.');
    return session;
  }

  function post(sb, s, bucket, nome, blob, tipo, onProg, ctl){
    return new Promise(function(res, rej){
      const base = String(sb.supabaseUrl || sb.storageUrl || '').replace(/\/+$/, '').replace(/\/storage\/v1$/, '');
      const x = new XMLHttpRequest(); if(ctl) ctl.xhr = x;
      x.open('POST', base + '/storage/v1/object/' + bucket + '/' + nome.split('/').map(encodeURIComponent).join('/'));
      x.setRequestHeader('Authorization', 'Bearer ' + s.access_token);
      x.setRequestHeader('apikey', sb.supabaseKey);
      x.setRequestHeader('Content-Type', tipo);
      x.setRequestHeader('cache-control', 'max-age=' + (bucket === 'status' ? 86400 : 31536000));
      x.setRequestHeader('x-upsert', 'false');
      x.upload.onprogress = function(e){ if(e.lengthComputable && onProg) onProg(e.loaded / e.total); };
      x.onload = function(){
        if(x.status >= 200 && x.status < 300) return res();
        let msg = ''; try{ const d = JSON.parse(x.responseText); msg = d.message || d.error || ''; }catch(e){}
        const er = new Error((msg || 'Erro') + ' (' + x.status + ')'); er.http = x.status; rej(er);
      };
      x.onerror = function(){ const er = new Error('Falha de rede ao enviar.'); er.rede = true; rej(er); };
      x.onabort = function(){ const er = new Error('cancelado'); er.cancelado = true; rej(er); };
      x.send(blob);
    });
  }

  // Envia um ficheiro e devolve o URL público. Tenta até 3 vezes se a rede falhar.
  async function enviar(sb, bucket, nome, blob, tipo, onProg, ctl, onRetry){
    tipo = String(tipo || blob.type || 'application/octet-stream').split(';')[0];
    const TENTATIVAS = 5;
    for(let t = 0; t < TENTATIVAS; t++){
      const s = await sessao(sb);
      try{ await post(sb, s, bucket, nome, blob, tipo, onProg, ctl); return sb.storage.from(bucket).getPublicUrl(nome).data.publicUrl; }
      catch(e){
        if(e.cancelado || !e.rede) throw e;
        if(t === TENTATIVAS - 1){ e.message = 'A ligação à internet falhou durante o envio. Verifica os dados ou o Wi‑Fi e tenta outra vez.'; throw e; }
        if(onRetry) onRetry();
        // se o aparelho ficou sem internet, espera que volte (até 20 s); senão pausa curta e crescente
        if(typeof navigator !== 'undefined' && navigator.onLine === false){
          await new Promise(function(r){ var f = function(){ window.removeEventListener('online', f); r(); }; window.addEventListener('online', f); setTimeout(f, 20000); });
        } else {
          await new Promise(function(r){ setTimeout(r, 1500 * (t + 1)); });
        }
      }
    }
  }

  // Apaga (sem esperar) ficheiros da própria pasta da pessoa.
  function apagar(sb, urls){
    sessao(sb).then(function(s){
      const me = s.user.id, porBucket = {};
      (urls || []).forEach(function(u){ const p = partes(u); if(p && p.path.startsWith(me + '/')) (porBucket[p.bucket] ||= []).push(p.path); });
      Object.keys(porBucket).forEach(function(b){ sb.storage.from(b).remove(porBucket[b]).catch(function(){}); });
    }).catch(function(){});
  }

  window.Envio = { enviar:enviar, apagar:apagar };
})();
