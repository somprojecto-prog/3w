/* 3W Seller Monetization — interface do Manager. Não processa nem simula pagamentos. */
(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const kz=n=>new Intl.NumberFormat('pt-AO',{maximumFractionDigits:0}).format(Number(n)||0)+' Kz';
  const modeName={free:'Gratuito',per_product:'Por produto',package:'Pacote',monthly:'Mensal',quarterly:'Trimestral',annual:'Anual'};
  const methodName={bank_transfer:'Transferência bancária',payment_reference:'Pagamento por referência',multicaixa_express:'MULTICAIXA Express',card:'Cartão',mobile_money:'Carteira móvel',cash:'Numerário/presencial',other:'Outro'};
  let plans=[],methods=[],payments=[],subs=[],exemptions=[],settings=null,summary={};
  function toast(s){ if(typeof showToast==='function') showToast(s); else alert(s); }
  function status(id,s,bad){const e=$(id);if(e){e.textContent=s;e.style.color=bad?'var(--danger)':'var(--success)';}}
  function error(e){const m=String(e&&e.message||e);toast(/seller_monetization/i.test(m)?'Falta aplicar supabase/seller-monetization.sql no Supabase.':'Não foi possível guardar: '+m);}
  function tableError(e){ if(e) throw e; }
  async function load(){
    const panel=$('smStatus'); if(!panel)return;
    if(!window.supabase && typeof supabase==='undefined'){panel.textContent='Supabase não está disponível.';return;}
    if(!supabase || modoDemo){panel.textContent='O módulo só funciona com uma sessão Manager autenticada e Supabase ativo.';return;}
    try{
      const [s,p,m,pay,sub,ex,sum]=await Promise.all([
        supabase.from('seller_monetization_settings').select('*').eq('singleton',true).maybeSingle(),
        supabase.from('seller_monetization_plans').select('*').order('created_at',{ascending:false}),
        supabase.from('seller_monetization_payment_methods').select('*').order('created_at',{ascending:false}),
        supabase.from('seller_monetization_payments').select('*').order('created_at',{ascending:false}).limit(100),
        supabase.from('seller_monetization_subscriptions').select('*').order('created_at',{ascending:false}).limit(500),
        supabase.from('seller_monetization_exemptions').select('*').order('created_at',{ascending:false}),
        supabase.rpc('seller_monetization_admin_summary')
      ]);
      tableError(s.error);tableError(p.error);tableError(m.error);tableError(pay.error);tableError(sub.error);tableError(ex.error);tableError(sum.error);
      settings=s.data||{billing_enabled:false,free_product_limit:null};plans=p.data||[];methods=m.data||[];payments=pay.data||[];subs=sub.data||[];exemptions=ex.data||[];summary=sum.data||{};
      render();
    }catch(e){console.warn('Seller monetization',e);panel.textContent='Não foi possível carregar. '+String(e.message||e);}
  }
  function render(){
    const enabled=!!(settings&&settings.billing_enabled);
    $('sm-enabled').checked=enabled;
    $('sm-free-limit').value=settings.free_product_limit==null?'':settings.free_product_limit;
    $('sm-enabled-label').textContent=enabled?'COBRANÇA ATIVA':'COBRANÇA DESLIGADA';
    $('sm-enabled-label').style.color=enabled?'var(--danger)':'var(--success)';
    const modeRevenue=Object.entries(summary.revenue_by_mode||{}).map(([mode,total])=>[`Receita ${modeName[mode]||mode}`,kz(total)]);
    $('sm-kpis').innerHTML=[['Vendedores pagantes',summary.paying_sellers||0],['Planos ativos',summary.active_subscriptions||0],['Planos expirados',summary.expired_subscriptions||0],['Receitas confirmadas',kz(summary.revenue_kz)],['Pagamentos pendentes',summary.pending_payments||0],...modeRevenue].map(x=>`<div class="rewards-card"><div class="kpi-label">${esc(x[0])}</div><div class="kpi-value">${esc(x[1])}</div></div>`).join('');
    $('sm-plans').innerHTML=plans.length?plans.map(p=>`<tr><td>${esc(p.name)}${p.description?`<div class="rewards-meta">${esc(p.description)}</div>`:''}</td><td>${esc(modeName[p.billing_mode]||p.billing_mode)}</td><td>${kz(p.price_kz)}${p.promotion_price_kz!=null?`<div class="rewards-meta">Promo: ${kz(p.promotion_price_kz)}</div>`:''}</td><td>${p.max_products==null?'Sem limite':esc(p.max_products)}</td><td>${p.credit_quantity==null?'—':esc(p.credit_quantity)}</td><td>${p.duration_days==null?'—':esc(p.duration_days)+' dias'}</td><td><button class="btn btn-outline" onclick="smEditPlan('${p.id}')">Editar</button> <button class="btn ${p.active?'btn-outline':'btn-gold'}" onclick="smTogglePlan('${p.id}',${!p.active})">${p.active?'Desativar':'Ativar'}</button></td></tr>`).join(''):'<tr><td colspan="7" class="empty-state">Ainda não existem planos. A cobrança mantém-se desligada.</td></tr>';
    $('sm-methods').innerHTML=methods.length?methods.map(m=>`<tr><td>${esc(m.name)}</td><td>${esc(methodName[m.method_type]||m.method_type)}</td><td>${m.reference_required?'Sim':'Não'}</td><td>${m.automatic_confirmation?'Bloqueada até gateway verificado':'Manual / pendente de confirmação'}</td><td>${m.active?'Ativo':'Inativo'}</td><td><button class="btn btn-outline" onclick="smToggleMethod('${m.id}',${!m.active})">${m.active?'Desativar':'Ativar'}</button> <button class="btn btn-outline" onclick="smDeleteMethod('${m.id}')">Apagar</button></td></tr>`).join(''):'<tr><td colspan="6" class="empty-state">Configura os métodos a oferecer. Nenhum tem confirmação automática neste módulo.</td></tr>';
    $('sm-exemptions').innerHTML=exemptions.length?exemptions.map(x=>`<div class="sm-row"><span>${esc(x.seller_id)} · ${esc(x.note||'Isento')}${x.expires_at?' · até '+esc(new Date(x.expires_at).toLocaleDateString('pt-PT')):''}</span><button class="btn btn-outline" onclick="smRemoveExemption('${x.seller_id}')">Remover</button></div>`).join(''):'<p class="empty-state">Sem isenções.</p>';
    $('sm-payments').innerHTML=payments.length?payments.map(p=>`<tr><td>${esc(String(p.id).slice(0,8))}</td><td>${esc(String(p.seller_id).slice(0,8))}</td><td>${kz(p.amount_kz)}</td><td>${esc(p.status)}</td><td>${esc(p.merchant_reference||'—')}</td><td>${esc(p.provider_transaction_id||'—')}</td><td>${['pending','under_review'].includes(p.status)?`${p.method_reference_required&&!p.merchant_reference?`<button class="btn btn-outline" onclick="smAssignReference('${p.id}')">Atribuir referência</button> `:''}<button class="btn btn-gold" onclick="smConfirm('${p.id}')">Confirmar após verificação externa</button> <button class="btn btn-outline" onclick="smClose('${p.id}','cancelled')">Cancelar</button>`:p.status==='paid'?`${esc(p.paid_at||'—')} <button class="btn btn-outline" onclick="smClose('${p.id}','refunded')">Registar reembolso externo</button>`:esc(p.status)}</td></tr>`).join(''):'<tr><td colspan="7" class="empty-state">Sem transações.</td></tr>';
  }
  function formPlan(p){
    $('sm-plan-id').value=p?p.id:'';$('sm-plan-name').value=p?p.name:'';$('sm-plan-desc').value=p?(p.description||''):'';$('sm-plan-mode').value=p?p.billing_mode:'free';$('sm-plan-price').value=p?p.price_kz:0;$('sm-plan-limit').value=p&&p.max_products!=null?p.max_products:'';$('sm-plan-credits').value=p&&p.credit_quantity!=null?p.credit_quantity:'';$('sm-plan-days').value=p&&p.duration_days!=null?p.duration_days:'';$('sm-plan-promo-name').value=p?(p.promotion_name||''):'';$('sm-plan-promo-price').value=p&&p.promotion_price_kz!=null?p.promotion_price_kz:'';$('sm-plan-promo-start').value=p&&p.promotion_starts_at?p.promotion_starts_at.slice(0,16):'';$('sm-plan-promo-end').value=p&&p.promotion_ends_at?p.promotion_ends_at.slice(0,16):'';$('sm-plan-active').checked=p?!!p.active:false;
  }
  async function savePlan(){
    const id=$('sm-plan-id').value, mode=$('sm-plan-mode').value, price=Number($('sm-plan-price').value||0);
    if(!supabase||modoDemo)return toast('Liga o Supabase e inicia sessão no Manager.');
    const payload={name:$('sm-plan-name').value.trim(),description:$('sm-plan-desc').value.trim()||null,billing_mode:mode,price_kz:price,max_products:$('sm-plan-limit').value===''?null:Number($('sm-plan-limit').value),credit_quantity:$('sm-plan-credits').value===''?null:Number($('sm-plan-credits').value),duration_days:$('sm-plan-days').value===''?null:Number($('sm-plan-days').value),promotion_name:$('sm-plan-promo-name').value.trim()||null,promotion_price_kz:$('sm-plan-promo-price').value===''?null:Number($('sm-plan-promo-price').value),promotion_starts_at:$('sm-plan-promo-start').value?new Date($('sm-plan-promo-start').value).toISOString():null,promotion_ends_at:$('sm-plan-promo-end').value?new Date($('sm-plan-promo-end').value).toISOString():null,active:$('sm-plan-active').checked,updated_at:new Date().toISOString()};
    if(!payload.name||price<0||![null].includes(payload.max_products)&&payload.max_products<0)return status('sm-plan-status','Revê o nome, preço e limite.',true);
    try{const r=id?await supabase.from('seller_monetization_plans').update(payload).eq('id',id):await supabase.from('seller_monetization_plans').insert([{...payload,created_by:(await supabase.auth.getUser()).data.user.id}]);tableError(r.error);formPlan(null);status('sm-plan-status','Plano guardado.');await load();}catch(e){error(e);}
  }
  async function saveSettings(){
    if(!supabase||modoDemo)return toast('Liga o Supabase e inicia sessão no Manager.');
    const enabled=$('sm-enabled').checked, raw=$('sm-free-limit').value;
    if(enabled&&!confirm('A cobrança vai passar a ser aplicada a novas publicações. Confirma que os planos, condições e pagamentos já foram testados?')){$('sm-enabled').checked=false;return;}
    try{const r=await supabase.from('seller_monetization_settings').upsert({singleton:true,billing_enabled:enabled,free_product_limit:raw===''?null:Number(raw),updated_at:new Date().toISOString(),updated_by:(await supabase.auth.getUser()).data.user.id},{onConflict:'singleton'});tableError(r.error);status('sm-config-status','Definições guardadas.');await load();}catch(e){error(e);}
  }
  async function saveMethod(){
    if(!supabase||modoDemo)return toast('Liga o Supabase e inicia sessão no Manager.');
    const name=$('sm-method-name').value.trim(), type=$('sm-method-type').value, ref=$('sm-method-ref').checked;
    if(!name)return status('sm-method-status','Indica o nome do método.',true);
    const user=(await supabase.auth.getUser()).data.user;
    try{const r=await supabase.from('seller_monetization_payment_methods').insert([{name,method_type:type,provider:$('sm-method-provider').value.trim()||null,instructions:$('sm-method-instructions').value.trim()||null,reference_required:ref,automatic_confirmation:false,active:$('sm-method-active').checked,public_config:{},created_by:user.id}]);tableError(r.error);$('sm-method-name').value='';$('sm-method-provider').value='';$('sm-method-instructions').value='';$('sm-method-ref').checked=false;status('sm-method-status','Método guardado; pagamentos continuam sujeitos a verificação.');await load();}catch(e){error(e);}
  }
  async function confirmPayment(id){
    if(!confirm('Confirma apenas depois de verificar o pagamento diretamente no canal financeiro ou junto do provedor. Ativar agora o plano associado?'))return;
    const ref=prompt('Referência de pagamento (se aplicável):','');if(ref===null)return;const tx=prompt('ID da transação no banco/provedor (se aplicável):','');if(tx===null)return;
    try{const r=await supabase.rpc('seller_monetization_confirm_payment',{p_payment_id:id,p_merchant_reference:ref.trim()||null,p_provider_transaction_id:tx.trim()||null});tableError(r.error);toast('Pagamento registado e plano ativado.');await load();}catch(e){error(e);}
  }
  async function assignReference(id){const ref=prompt('Introduz a referência única gerada no portal/banco do fornecedor. Não inventes uma referência.','');if(ref===null||!ref.trim())return;try{const r=await supabase.rpc('seller_monetization_admin_assign_reference',{p_payment_id:id,p_reference:ref.trim()});tableError(r.error);toast('Referência guardada para o vendedor.');await load();}catch(e){error(e);}}
  async function closePayment(id,status){const note=prompt(status==='refunded'?'Confirma o reembolso fora do 3W já processado. Introduz a referência/comprovativo interno:':'Indica o motivo do cancelamento:','');if(note===null||!note.trim())return;if(!confirm(status==='refunded'?'Registar como reembolsado (não envia fundos)?':'Cancelar este pedido pendente?'))return;try{const r=await supabase.rpc('seller_monetization_admin_close_payment',{p_payment_id:id,p_status:status,p_note:note.trim()});tableError(r.error);toast(status==='refunded'?'Reembolso registado; nenhum valor foi transferido por esta ação.':'Pedido cancelado.');await load();}catch(e){error(e);}}
  const presets={
    appypay_ref:{name:'Referência Multicaixa via AppyPay',type:'payment_reference',provider:'AppyPay / banco de apoio',reference:true,info:'Integração API e referência com notificação descritas pela AppyPay. Confirmar contrato, elegibilidade do marketplace, moeda/liquidação e credenciais com AppyPay e banco.'},
    paypay_ref:{name:'Referência Multicaixa via PayPay Africa',type:'payment_reference',provider:'PayPay Africa',reference:true,info:'API oficial descreve Multicaixa Reference e estados/webhooks; documentação indica montante acima de 1.000 Kz. Confirmar contrato, aprovação e disponibilidade.'},
    emis_express:{name:'MULTICAIXA Express via EMIS GPO',type:'multicaixa_express',provider:'EMIS / banco comercial',reference:false,info:'A EMIS descreve GPO por API/iFrame e Express; adesão via banco e certificação podem ser necessárias. Referência e cartões não confirmados como activos no serviço actual.'},
    appypay_express:{name:'MULTICAIXA Express via AppyPay',type:'multicaixa_express',provider:'AppyPay / banco de apoio',reference:false,info:'Confirmar contrato bancário, aprovação do marketplace, API, notificações e liquidação em Kz com o fornecedor.'},
    unitel_appy:{name:'UNITEL Money via AppyPay',type:'mobile_money',provider:'AppyPay / UNITEL Money',reference:false,info:'O gateway anuncia integração API/checkout; referência própria da carteira não confirmada. Confirmar contrato e reconciliação.'},
    bank_manual:{name:'Transferência bancária — confirmação manual',type:'bank_transfer',provider:'Banco a indicar pela 3W',reference:false,info:'Transferência manual não é confirmada automaticamente. O Manager deve verificar o crédito na conta antes de activar o plano.'},
    afrimoney_manual:{name:'Afrimoney — comerciante / manual',type:'mobile_money',provider:'Afrimoney / Africell',reference:false,info:'Serviço a comerciantes anunciado; API/webhook e referência para marketplace não confirmados. Não activar até obter confirmação escrita.'},
    generic:{name:'Outro método — configuração manual',type:'other',provider:'',reference:false,info:'Descreve apenas instruções aprovadas pelo fornecedor. Não introduzas palavras-passe, chaves API nem dados completos de cartão.'}
  };
  function preset(){const p=presets[$('sm-method-preset').value];if(!p)return;$('sm-method-name').value=p.name;$('sm-method-type').value=p.type;$('sm-method-provider').value=p.provider;$('sm-method-ref').checked=p.reference;$('sm-method-instructions').value=p.info;$('sm-method-active').checked=false;}
  async function saveExemption(){const id=$('sm-exempt-user').value.trim();if(!/^[0-9a-f-]{36}$/i.test(id))return status('sm-config-status','Indica um UUID válido do vendedor.',true);const exp=$('sm-exempt-expiry').value;try{const r=await supabase.from('seller_monetization_exemptions').upsert({seller_id:id,note:$('sm-exempt-note').value.trim()||null,expires_at:exp?new Date(exp).toISOString():null,created_by:(await supabase.auth.getUser()).data.user.id},{onConflict:'seller_id'});tableError(r.error);$('sm-exempt-user').value='';$('sm-exempt-note').value='';$('sm-exempt-expiry').value='';toast('Isenção guardada.');await load();}catch(e){error(e);}}
  async function removeExemption(id){if(!confirm('Remover a isenção deste vendedor?'))return;try{const r=await supabase.from('seller_monetization_exemptions').delete().eq('seller_id',id);tableError(r.error);await load();}catch(e){error(e);}}
  async function toggleRow(table,id,val){try{const r=await supabase.from(table).update({active:val,updated_at:new Date().toISOString()}).eq('id',id);tableError(r.error);await load();}catch(e){error(e);}}
  async function deleteMethod(id){if(!confirm('Apagar este método?'))return;try{const r=await supabase.from('seller_monetization_payment_methods').delete().eq('id',id);tableError(r.error);await load();}catch(e){error(e);}}
  window.smLoad=load;window.smSavePlan=savePlan;window.smSaveSettings=saveSettings;window.smSaveMethod=saveMethod;window.smEditPlan=id=>formPlan(plans.find(x=>x.id===id));window.smTogglePlan=(id,val)=>toggleRow('seller_monetization_plans',id,val);window.smToggleMethod=(id,val)=>toggleRow('seller_monetization_payment_methods',id,val);window.smDeleteMethod=deleteMethod;window.smConfirm=confirmPayment;window.smNewPlan=()=>formPlan(null);window.smPreset=preset;window.smSaveExemption=saveExemption;window.smRemoveExemption=removeExemption;window.smAssignReference=assignReference;window.smClose=closePayment;
})();
