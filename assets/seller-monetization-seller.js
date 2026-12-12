/* Painel pessoal do plano vendedor; pagamentos permanecem pendentes até verificação Manager. */
(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const kz=n=>new Intl.NumberFormat('pt-AO',{maximumFractionDigits:0}).format(Number(n)||0)+' Kz';
  const modes={free:'Gratuito',per_product:'Por publicação',package:'Pacote',monthly:'Mensal',quarterly:'Trimestral',annual:'Anual'};
  function offerCard(p,methods,activePending,hasCurrent){
    const now=Date.now(),promo=p.promotion_price_kz!=null&&(!p.promotion_starts_at||new Date(p.promotion_starts_at).getTime()<=now)&&(!p.promotion_ends_at||new Date(p.promotion_ends_at).getTime()>now),amount=promo?p.promotion_price_kz:p.price_kz;
    const free=p.billing_mode==='free'||Number(amount)===0;
    const action=free?`<button type="button" onclick="smSellerClaimFree('${esc(p.id)}')" ${hasCurrent?'disabled':''}>${hasCurrent?'Já tens um plano ativo':'Ativar plano gratuito'}</button>`:`<label>Método de pagamento<select id="sm-paymethod-${esc(p.id)}"><option value="">Escolher…</option>${methods.map(m=>`<option value="${esc(m.id)}">${esc(m.name)}${m.reference_required?' · referência':''}</option>`).join('')}</select></label><button type="button" onclick="smSellerRequest('${esc(p.id)}')" ${activePending?'disabled':''}>${activePending?'Pedido pendente':hasCurrent?'Solicitar renovação/actualização':'Solicitar plano'}</button>`;
    return `<article class="sm-offer"><b>${esc(p.name)}</b><span>${esc(p.description||modes[p.billing_mode]||'')}</span><strong>${kz(amount)}</strong><small>${p.max_products==null?'Sem limite':esc(p.max_products)+' produtos'}${p.duration_days?' · '+p.duration_days+' dias':''}${p.credit_quantity?' · '+p.credit_quantity+' créditos':''}</small>${action}</article>`;
  }
  async function load(userId){
    const box=$('sellerPlan');if(!box||!userId)return;
    try{
      const [cfg,subs,plans,methods,products,pays]=await Promise.all([
        sb.from('seller_monetization_settings').select('*').eq('singleton',true).maybeSingle(),
        sb.from('seller_monetization_subscriptions').select('*').eq('seller_id',userId).order('created_at',{ascending:false}).limit(20),
        sb.from('seller_monetization_plans').select('*').eq('active',true).order('price_kz'),
        sb.from('seller_monetization_payment_methods').select('*').eq('active',true).order('name'),
        sb.from('products').select('id,moderation_status',{count:'exact'}).eq('seller_id',userId),
        sb.from('seller_monetization_payments').select('*').eq('seller_id',userId).order('created_at',{ascending:false}).limit(10)
      ]);
      const err=[cfg,subs,plans,methods,products,pays].find(x=>x.error);if(err)throw err.error;
      const enabled=!!(cfg.data&&cfg.data.billing_enabled), count=products.count??(products.data||[]).length;
      const current=(subs.data||[]).find(s=>s.status==='active'&&(!s.starts_at||new Date(s.starts_at)<=new Date())&&(!s.expires_at||new Date(s.expires_at)>new Date()));
      const planSummary=$('profilePlanValue'); if(planSummary) planSummary.textContent=current?(current.billing_mode==='free'?'Gratuito':(modes[current.billing_mode]||'Ativo')):(enabled?'Sem plano ativo':'Gratuito');
      const history=(pays.data||[]).map(p=>`<div class="sm-row"><span>${kz(p.amount_kz)} · ${esc(p.status)}${p.merchant_reference?' · Referência: '+esc(p.merchant_reference):''}${p.method_instructions?`<div class="sm-safe">${esc(p.method_instructions)}</div>`:''}</span><small>${new Date(p.created_at).toLocaleDateString('pt-PT')}</small></div>`).join('');
      const stats=current?`<div class="sm-stats"><span>Plano <b>${esc(modes[current.billing_mode]||current.billing_mode)}</b></span><span>Pago <b>${kz(current.price_paid_kz)}</b></span><span>Início <b>${current.starts_at?new Date(current.starts_at).toLocaleDateString('pt-PT'):'—'}</b></span><span>Validade <b>${current.expires_at?new Date(current.expires_at).toLocaleDateString('pt-PT'):'Sem prazo'}</b></span><span>Produtos publicados <b>${count}</b></span><span>Limite <b>${current.product_limit_snapshot==null?'Sem limite':current.product_limit_snapshot}</b></span><span>Vagas restantes <b>${current.product_limit_snapshot==null?'Sem limite':Math.max(0,current.product_limit_snapshot-count)}</b></span><span>Créditos restantes <b>${current.credits_remaining}</b></span></div>`:`<div class="sm-stats"><span>Plano atual <b>${enabled?'Sem plano pago':'Gratuito · cobrança desligada'}</b></span><span>Produtos publicados <b>${count}</b></span><span>Limite gratuito <b>${!enabled?'Sem limite neste momento':cfg.data?.free_product_limit??'Sem limite definido'}</b></span></div>`;
      const activePending=(pays.data||[]).some(p=>['pending','under_review'].includes(p.status));
      const offers=enabled?`<div class="sm-offers"><h3>${current?'Renovar ou actualizar plano':'Planos disponíveis'}</h3>${(plans.data||[]).map(p=>offerCard(p,methods.data||[],activePending,!!current)).join('')||'<p>O Manager ainda não publicou planos e métodos de pagamento ativos.</p>'}<p class="sm-safe">O pedido só fica ativo depois de o pagamento ser verificado. Renovações e actualizações pagas após um plano com validade ficam agendadas para o seu termo. Não introduzas dados de cartão nesta página. Pagamentos por referência dependem das instruções e confirmação do método selecionado.</p></div>`:'';
      box.innerHTML=`<div class="sm-head"><div><span class="sm-kicker">ÁREA DO VENDEDOR</span><h2>Meu Plano</h2><p>Consulta os limites, a validade e os teus pagamentos.</p></div><span class="sm-badge">${enabled?'MONETIZAÇÃO ATIVA':'GRATUITO'}</span></div>${stats}${offers}${history?`<details class="sm-history"><summary>Histórico de pagamentos</summary>${history}</details>`:''}`;
    }catch(e){const planSummary=$('profilePlanValue');if(planSummary)planSummary.textContent='Gratuito';console.warn('Meu Plano',e);box.innerHTML='<div class="sm-head"><div><span class="sm-kicker">ÁREA DO VENDEDOR</span><h2>Meu Plano</h2></div></div><p class="sm-safe">A gestão de planos ainda não foi ativada na base de dados. O teu fluxo atual de publicação continua disponível.</p>';}
  }
  async function claimFree(planId){if(!confirm('Ativar este plano gratuito?'))return;try{const r=await sb.rpc('seller_monetization_claim_free_plan',{p_plan_id:planId});if(r.error)throw r.error;alert('Plano gratuito ativado.');await load(ME);}catch(e){console.warn(e);alert('Não foi possível ativar o plano. Confirma se a cobrança está ativa e se não tens já outro plano vigente.');}}
  async function request(planId){
    const sel=$('sm-paymethod-'+planId), method=sel&&sel.value;if(!method)return alert('Escolhe primeiro um método de pagamento.');
    if(!confirm('Criar um pedido pendente para este plano? O pedido não será considerado pago até confirmação pelo Manager.'))return;
    try{const r=await sb.rpc('seller_monetization_request_payment',{p_plan_id:planId,p_method_id:method});if(r.error)throw r.error;const d=r.data||{};let msg='Pedido criado e pendente de confirmação.';if(d.reference_required)msg+=' O método exige referência: aguarda as instruções do Manager.';if(d.instructions)msg+='\n\n'+d.instructions;alert(msg);await load(ME);}catch(e){console.error(e);alert(/BILLING_DISABLED/.test(String(e.message||e))?'A monetização ainda está desligada.':/seller_monetization/.test(String(e.message||e))?'Falta aplicar a migração de monetização no Supabase.':'Não foi possível criar o pedido. Contacta o Manager.');}
  }
  window.loadSellerPlan=load;window.smSellerRequest=request;window.smSellerClaimFree=claimFree;
})();
