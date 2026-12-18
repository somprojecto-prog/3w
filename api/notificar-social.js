// Push social 3W: novo seguidor, pedido de amizade, gosto e comentário em vídeo.
// O servidor valida o evento na base de dados e escolhe o destinatário.
import webpush from 'web-push';
import { claimActivityPush } from './_activity-push.js';
import { origemValida, limite } from './_seguranca.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RELACOES = {
  novo_seguidor: { tabela:'follows', titulo:'Começou a seguir-te', texto:'está a seguir o teu perfil.' },
  pedido_amizade: { tabela:'friendships', titulo:'Novo pedido de amizade', texto:'enviou-te um pedido de amizade.' }
};

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error:'Método não permitido' }); }
  if (!origemValida(req)) return res.status(403).json({ error:'Origem não permitida' });

  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY)
    return res.status(500).json({ error:'Configuração do servidor incompleta' });

  try {
    const base = SUPABASE_URL.replace(/\/+$/, '');
    const admin = { apikey:SUPABASE_SERVICE_ROLE_KEY, Authorization:`Bearer ${SUPABASE_SERVICE_ROLE_KEY}` };
    const rest = (path, options={}) => fetch(`${base}/rest/v1/${path}`, { ...options, headers:{ ...admin, ...(options.headers||{}) } });
    const json = async r => r.ok ? r.json() : [];
    const token = (req.headers.authorization||'').replace(/^Bearer\s+/i,'');
    if (!token) return res.status(401).json({ error:'Sem sessão' });
    const rUser = await fetch(`${base}/auth/v1/user`, { headers:{ apikey:SUPABASE_SERVICE_ROLE_KEY, Authorization:`Bearer ${token}` } });
    if (!rUser.ok) return res.status(401).json({ error:'Sessão inválida' });
    const user = await rUser.json();
    const body = req.body||{}, event = String(body.tipo||'');
    if (!Object.hasOwn(RELACOES,event) && !['gosto_video','comentario_video','gosto_status'].includes(event))
      return res.status(400).json({ error:'Tipo inválido' });
    if (!limite(`notificar-social:${user.id}`,60,60000)) return res.status(429).json({ error:'Muitos alertas. Espera um minuto.' });

    let recipient='', title='', message='', url='/mercado/notificacoes.html', markerTable='', markerFilter='', eventKey='', activityKey='';
    const agora = new Date().toISOString();
    const claim = async (table, filter, marker='push_notified_at') => {
      const r = await rest(`${table}?${filter}&${marker}=is.null`, {
        method:'PATCH',
        headers:{ 'Content-Type':'application/json', Prefer:'return=representation' },
        body:JSON.stringify({ [marker]:agora })
      });
      if (!r.ok) throw new Error('Não foi possível reservar o evento de push.');
      return r.json();
    };
    const recente = created => !!created && Date.now()-new Date(created).getTime() <= 48*60*60*1000;

    if (Object.hasOwn(RELACOES,event)) {
      const target = String(body.target_id||'');
      if (!UUID.test(target) || target===user.id) return res.status(400).json({ error:'Destinatário inválido' });
      const cfg=RELACOES[event];
      const filter=event==='novo_seguidor'
        ? `follower_id=eq.${user.id}&following_id=eq.${target}`
        : `requester_id=eq.${user.id}&addressee_id=eq.${target}&status=eq.pending`;
      const found=await json(await rest(`${cfg.tabela}?${filter}&select=created_at,push_notified_at`));
      if (!found.length) return res.status(403).json({ error:'A relação já não está ativa ou não corresponde ao pedido.' });
      if (!recente(found[0].created_at)) return res.status(200).json({ ok:true, aviso:'O acontecimento já não está dentro da janela de entrega.' });
      const claimed=await claim(cfg.tabela,filter);
      if (!claimed.length) return res.status(200).json({ ok:true, enviados:0, aviso:'Este alerta já foi enviado.' });
      recipient=target; title=cfg.titulo; message=cfg.texto;
      url=`/mercado/perfil.html?u=${encodeURIComponent(target)}`;
      eventKey=`${event}:${user.id}:${target}`;
      activityKey=event==='novo_seguidor'?`follow:${user.id}:${target}`:`friendship:${user.id}:${target}`;
    } else if (event==='gosto_video') {
      const videoId=String(body.video_id||'');
      if (!UUID.test(videoId)) return res.status(400).json({ error:'Vídeo inválido' });
      const like=(await json(await rest(`video_likes?video_id=eq.${videoId}&user_id=eq.${user.id}&select=created_at,push_notified_at`)))[0];
      if (!like) return res.status(403).json({ error:'Gosto não encontrado' });
      if (!recente(like.created_at)) return res.status(200).json({ ok:true, aviso:'O gosto já não está dentro da janela de entrega.' });
      const video=(await json(await rest(`videos?id=eq.${videoId}&select=id,user_id,caption`)))[0];
      if (!video || video.user_id===user.id) return res.status(200).json({ ok:true, enviados:0 });
      const claimed=await claim('video_likes',`video_id=eq.${videoId}&user_id=eq.${user.id}`);
      if (!claimed.length) return res.status(200).json({ ok:true, enviados:0, aviso:'Este alerta já foi enviado.' });
      recipient=video.user_id; title='Gostaram do teu vídeo';
      message=`gostou do teu vídeo${video.caption?' “'+String(video.caption).slice(0,70)+'”':''}.`;
      url=`/mercado/videos.html?v=${encodeURIComponent(videoId)}`;
      markerTable='video_likes'; eventKey=`gosto_video:${videoId}:${user.id}`;
      activityKey=`video_like:${videoId}:${user.id}`;
    } else if (event==='gosto_status') {
      const statusId=String(body.status_id||'');
      if (!UUID.test(statusId)) return res.status(400).json({ error:'Estado inválido' });
      const like=(await json(await rest(`status_views?status_id=eq.${statusId}&viewer_id=eq.${user.id}&liked=eq.true&select=viewed_at,like_push_notified_at`)))[0];
      if (!like) return res.status(403).json({ error:'Gosto não encontrado' });
      const status=(await json(await rest(`statuses?id=eq.${statusId}&select=id,user_id`)))[0];
      if (!status || status.user_id===user.id) return res.status(200).json({ ok:true, enviados:0 });
      const claimed=await claim('status_views',`status_id=eq.${statusId}&viewer_id=eq.${user.id}&liked=eq.true`,'like_push_notified_at');
      if (!claimed.length) return res.status(200).json({ ok:true, enviados:0, aviso:'Este alerta já foi enviado.' });
      recipient=status.user_id; title='Gostaram do teu estado'; message='gostou do teu estado.';
      url='/mercado/status.html'; eventKey=`gosto_status:${statusId}:${user.id}`;
      activityKey=`status_like:${statusId}:${user.id}`;
    } else {
      const commentId=String(body.comment_id||'');
      if (!UUID.test(commentId)) return res.status(400).json({ error:'Comentário inválido' });
      const comment=(await json(await rest(`video_comments?id=eq.${commentId}&user_id=eq.${user.id}&select=id,video_id,body,created_at,push_notified_at`)))[0];
      if (!comment) return res.status(403).json({ error:'Comentário não encontrado' });
      if (!recente(comment.created_at)) return res.status(200).json({ ok:true, aviso:'O comentário já não está dentro da janela de entrega.' });
      const video=(await json(await rest(`videos?id=eq.${comment.video_id}&select=id,user_id`)))[0];
      if (!video || video.user_id===user.id) return res.status(200).json({ ok:true, enviados:0 });
      const claimed=await claim('video_comments',`id=eq.${commentId}&user_id=eq.${user.id}`);
      if (!claimed.length) return res.status(200).json({ ok:true, enviados:0, aviso:'Este alerta já foi enviado.' });
      recipient=video.user_id; title='Novo comentário no teu vídeo';
      message=String(comment.body||'comentou no teu vídeo.').slice(0,120);
      url=`/mercado/videos.html?v=${encodeURIComponent(comment.video_id)}&c=1`;
      markerTable='video_comments'; eventKey=`comentario_video:${commentId}`;
      activityKey=`video_comment:${commentId}`;
    }

    const coordinated=await claimActivityPush(rest,activityKey);
    if(coordinated.present&&!coordinated.claimed)
      return res.status(200).json({ ok:true, enviados:0, aviso:'Este alerta já está reservado para envio automático.' });

    const [subs, emissorRows]=await Promise.all([
      json(await rest(`chat_push_subscriptions?user_id=eq.${recipient}&select=id,endpoint,p256dh,auth`)),
      json(await rest(`customers?auth_user_id=eq.${user.id}&select=full_name,username,avatar_url`))
    ]);
    if (!subs.length) return res.status(200).json({ ok:true, enviados:0, aviso:'Sem dispositivos subscritos' });
    const emissor=emissorRows[0]||{}, nome=String(emissor.full_name||emissor.username||'Um utilizador').slice(0,50);
    if (event==='novo_seguidor' || event==='pedido_amizade')
      url=emissor.username?`/mercado/perfil.html?u=${encodeURIComponent(emissor.username)}`:'/mercado/notificacoes.html';
    const payload=JSON.stringify({
      title,
      body:`${nome} ${message}`,
      tipo:event,
      icon:'/assets/notif-mensagem.png',
      image:emissor.avatar_url || '/assets/notif-mensagem.png',
      badge:'/assets/badge-mensagem.png',
      tag:`${eventKey}`,
      from:user.id,
      url
    });
    webpush.setVapidDetails('mailto:contacto@roquedigital.com',VAPID_PUBLIC_KEY,VAPID_PRIVATE_KEY);
    const expirados=[];
    const resultados=await Promise.allSettled(subs.map(s=>webpush.sendNotification(
      { endpoint:s.endpoint, keys:{ p256dh:s.p256dh, auth:s.auth } },payload,{ urgency:'high',TTL:2419200 }
    ).catch(err=>{if(err&&(err.statusCode===404||err.statusCode===410))expirados.push(s.id);throw err;})));
    if (expirados.length) await rest(`chat_push_subscriptions?id=in.(${expirados.join(',')})`,{method:'DELETE'}).catch(()=>{});
    const enviados=resultados.filter(r=>r.status==='fulfilled').length;
    return res.status(200).json({ ok:true, enviados, falhas:resultados.length-enviados, markerTable:event==='gosto_video'||event==='comentario_video'?markerTable:undefined });
  } catch (err) {
    console.error('notificar-social: erro interno.');
    return res.status(500).json({ error:'Erro interno' });
  }
}
