/* status-float.js — botão redondo de STATUS (canto inferior direito).
   Mostra quantas pessoas têm status novo por ver e a foto da mais recente. */
(function(){
  var URL_SB = 'https://ijbkwdtooypmgngtuwpy.supabase.co';
  var KEY_SB = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlqYmt3ZHRvb3lwbWduZ3R1d3B5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg5ODM5NTgsImV4cCI6MjEwNDU1OTk1OH0.YQLmJrag4GT_EDes3t0SfzgGyAAsDl8z1FNnSWyys1Q';
  function vistos(){ try{ return new Set(JSON.parse(localStorage.getItem('st_seen') || '[]')); }catch(e){ return new Set(); } }
  async function atualizar(){
    var btn = document.querySelector('.status-float'); if(!btn || !window.supabase) return;
    try{
      var sb = window.__sfClient || (window.__sfClient = window.supabase.createClient(URL_SB, KEY_SB));
      var ses = (await sb.auth.getSession()).data.session; if(!ses) return;
      var me = ses.user.id;
      var r = await sb.from('statuses').select('id,user_id,created_at').gt('expires_at', new Date().toISOString()).order('created_at', { ascending:false }).limit(300);
      if(r.error) return;
      var v = vistos(), pessoas = [], porVer = {}, mute = new Set(); try{ mute = new Set(JSON.parse(localStorage.getItem('st_mute') || '[]')); }catch(e){}
      (r.data || []).forEach(function(s){ if(s.user_id === me || v.has(s.id) || mute.has(s.user_id)) return; if(!porVer[s.user_id]){ porVer[s.user_id] = 1; pessoas.push(s.user_id); } });
      var badge = btn.querySelector('.sf-badge');
      btn.classList.toggle('has-new', pessoas.length > 0);
      if(badge){ badge.hidden = !pessoas.length; badge.textContent = pessoas.length > 9 ? '9+' : String(pessoas.length); }
      btn.setAttribute('aria-label', pessoas.length ? pessoas.length + ' pessoas com status novo' : 'Ver status');
      if(pessoas.length){
        var n = await sb.rpc('chat_user_names', { ids:[pessoas[0]] });
        var u = n.data && n.data[0] && n.data[0].avatar_url;
        if(u && /^https?:\/\//i.test(u)){
          var inn = btn.querySelector('.sf-in'); var img = document.createElement('img'); img.alt = ''; img.src = u;
          img.onerror = function(){ img.remove(); };
          inn.innerHTML = ''; inn.appendChild(img);
        }
      }
    }catch(e){}
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', atualizar); else atualizar();
  document.addEventListener('visibilitychange', function(){ if(!document.hidden) atualizar(); });
})();
