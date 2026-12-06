-- 3W Seller Monetization — migração manual, idempotente e sem eliminar dados existentes.
-- Cobrança começa DESLIGADA. Reveja o esquema, faça backup e aplique no SQL Editor
-- do projeto Supabase. Nenhum gateway nem credencial fica armazenado nesta migração.

begin;

create table if not exists public.seller_monetization_settings (
  singleton boolean primary key default true check (singleton),
  billing_enabled boolean not null default false,
  free_product_limit integer check (free_product_limit is null or free_product_limit >= 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
insert into public.seller_monetization_settings(singleton,billing_enabled,free_product_limit)
values (true,false,null) on conflict(singleton) do nothing;

create table if not exists public.seller_monetization_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 100),
  description text,
  billing_mode text not null check (billing_mode in ('free','per_product','package','monthly','quarterly','annual')),
  price_kz numeric(14,2) not null default 0 check (price_kz >= 0),
  max_products integer check (max_products is null or max_products >= 0),
  credit_quantity integer check (credit_quantity is null or credit_quantity >= 0),
  duration_days integer check (duration_days is null or duration_days > 0),
  promotion_name text,
  promotion_price_kz numeric(14,2) check (promotion_price_kz is null or promotion_price_kz >= 0),
  promotion_starts_at timestamptz,
  promotion_ends_at timestamptz,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  check ((billing_mode='free' and price_kz=0) or (billing_mode<>'free' and price_kz>0)),
  check (billing_mode<>'package' or coalesce(credit_quantity,0)>0),
  check (billing_mode not in ('monthly','quarterly','annual') or duration_days is not null),
  check (promotion_ends_at is null or promotion_starts_at is null or promotion_ends_at>promotion_starts_at),
  check (promotion_price_kz is null or promotion_price_kz>0 or billing_mode='free')
);
create index if not exists seller_monetization_plans_active_idx on public.seller_monetization_plans(active,billing_mode);

create table if not exists public.seller_monetization_payment_methods (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 100),
  method_type text not null check (method_type in ('bank_transfer','payment_reference','multicaixa_express','card','mobile_money','cash','other')),
  provider text,
  instructions text,
  reference_required boolean not null default false,
  automatic_confirmation boolean not null default false,
  active boolean not null default false,
  public_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);

create table if not exists public.seller_monetization_exemptions (
  seller_id uuid primary key references auth.users(id) on delete cascade,
  note text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);

create table if not exists public.seller_monetization_subscriptions (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references auth.users(id) on delete restrict,
  plan_id uuid references public.seller_monetization_plans(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','active','expired','cancelled','refunded')),
  billing_mode text not null check (billing_mode in ('free','per_product','package','monthly','quarterly','annual')),
  price_paid_kz numeric(14,2) not null default 0 check (price_paid_kz>=0),
  product_limit_snapshot integer check (product_limit_snapshot is null or product_limit_snapshot>=0),
  credits_total integer not null default 0 check (credits_total>=0),
  credits_remaining integer not null default 0 check (credits_remaining>=0 and credits_remaining<=credits_total),
  starts_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  check (expires_at is null or starts_at is null or expires_at>starts_at)
);
create index if not exists seller_monetization_sub_seller_idx on public.seller_monetization_subscriptions(seller_id,status,expires_at desc);

create table if not exists public.seller_monetization_payments (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references auth.users(id) on delete restrict,
  plan_id uuid references public.seller_monetization_plans(id) on delete set null,
  subscription_id uuid references public.seller_monetization_subscriptions(id) on delete set null,
  payment_method_id uuid references public.seller_monetization_payment_methods(id) on delete set null,
  method_reference_required boolean not null default false,
  method_instructions text,
  amount_kz numeric(14,2) not null check (amount_kz>=0),
  billing_mode_snapshot text check (billing_mode_snapshot in ('free','per_product','package','monthly','quarterly','annual')),
  product_limit_snapshot integer check (product_limit_snapshot is null or product_limit_snapshot>=0),
  credits_snapshot integer check (credits_snapshot is null or credits_snapshot>=0),
  duration_days_snapshot integer check (duration_days_snapshot is null or duration_days_snapshot>0),
  status text not null default 'pending' check (status in ('pending','under_review','paid','failed','refunded','cancelled')),
  merchant_reference text,
  provider_transaction_id text,
  proof_url text,
  paid_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id) on delete set null,
  unique(provider_transaction_id)
);
alter table public.seller_monetization_payments add column if not exists method_reference_required boolean not null default false;
alter table public.seller_monetization_payments add column if not exists method_instructions text;
alter table public.seller_monetization_payments add column if not exists billing_mode_snapshot text;
alter table public.seller_monetization_payments add column if not exists product_limit_snapshot integer;
alter table public.seller_monetization_payments add column if not exists credits_snapshot integer;
alter table public.seller_monetization_payments add column if not exists duration_days_snapshot integer;
create index if not exists seller_monetization_payment_status_idx on public.seller_monetization_payments(status,created_at desc);
create index if not exists seller_monetization_payment_seller_idx on public.seller_monetization_payments(seller_id,created_at desc);

create table if not exists public.seller_monetization_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references auth.users(id) on delete restrict,
  seller_id uuid references auth.users(id) on delete set null,
  target_type text not null,
  target_id uuid,
  action text not null,
  old_data jsonb,
  new_data jsonb,
  note text,
  created_at timestamptz not null default now()
);

create or replace function public.seller_monetization_is_manager()
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select auth.uid() is not null and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('admin','gestor'));
$$;
revoke all on function public.seller_monetization_is_manager() from public,anon;
grant execute on function public.seller_monetization_is_manager() to authenticated;

alter table public.seller_monetization_settings enable row level security;
alter table public.seller_monetization_plans enable row level security;
alter table public.seller_monetization_payment_methods enable row level security;
alter table public.seller_monetization_exemptions enable row level security;
alter table public.seller_monetization_subscriptions enable row level security;
alter table public.seller_monetization_payments enable row level security;
alter table public.seller_monetization_audit enable row level security;
revoke all on public.seller_monetization_settings,public.seller_monetization_plans,public.seller_monetization_payment_methods,public.seller_monetization_exemptions,public.seller_monetization_subscriptions,public.seller_monetization_payments,public.seller_monetization_audit from public,anon,authenticated;
grant select,insert,update,delete on public.seller_monetization_settings,public.seller_monetization_plans,public.seller_monetization_payment_methods,public.seller_monetization_exemptions to authenticated;
grant select on public.seller_monetization_subscriptions,public.seller_monetization_payments,public.seller_monetization_audit to authenticated;

drop policy if exists seller_monetization_settings_read on public.seller_monetization_settings;
create policy seller_monetization_settings_read on public.seller_monetization_settings for select to authenticated using (true);
drop policy if exists seller_monetization_settings_manager_write on public.seller_monetization_settings;
create policy seller_monetization_settings_manager_write on public.seller_monetization_settings for all to authenticated using(public.seller_monetization_is_manager()) with check(public.seller_monetization_is_manager());
drop policy if exists seller_monetization_plans_read on public.seller_monetization_plans;
create policy seller_monetization_plans_read on public.seller_monetization_plans for select to authenticated using(active or public.seller_monetization_is_manager());
drop policy if exists seller_monetization_plans_manager_write on public.seller_monetization_plans;
create policy seller_monetization_plans_manager_write on public.seller_monetization_plans for all to authenticated using(public.seller_monetization_is_manager()) with check(public.seller_monetization_is_manager());
drop policy if exists seller_monetization_methods_read on public.seller_monetization_payment_methods;
create policy seller_monetization_methods_read on public.seller_monetization_payment_methods for select to authenticated using(active or public.seller_monetization_is_manager());
drop policy if exists seller_monetization_methods_manager_write on public.seller_monetization_payment_methods;
create policy seller_monetization_methods_manager_write on public.seller_monetization_payment_methods for all to authenticated using(public.seller_monetization_is_manager()) with check(public.seller_monetization_is_manager());
drop policy if exists seller_monetization_exemptions_manager on public.seller_monetization_exemptions;
create policy seller_monetization_exemptions_manager on public.seller_monetization_exemptions for all to authenticated using(public.seller_monetization_is_manager()) with check(public.seller_monetization_is_manager());
drop policy if exists seller_monetization_sub_read on public.seller_monetization_subscriptions;
create policy seller_monetization_sub_read on public.seller_monetization_subscriptions for select to authenticated using(seller_id=auth.uid() or public.seller_monetization_is_manager());
drop policy if exists seller_monetization_pay_read on public.seller_monetization_payments;
create policy seller_monetization_pay_read on public.seller_monetization_payments for select to authenticated using(seller_id=auth.uid() or public.seller_monetization_is_manager());
drop policy if exists seller_monetization_audit_manager_read on public.seller_monetization_audit;
create policy seller_monetization_audit_manager_read on public.seller_monetization_audit for select to authenticated using(public.seller_monetization_is_manager());

create or replace function public.seller_monetization_confirm_payment(p_payment_id uuid,p_merchant_reference text default null,p_provider_transaction_id text default null)
returns jsonb language plpgsql security definer set search_path=public,auth,pg_temp as $$
declare v_actor uuid:=auth.uid(); v_pay public.seller_monetization_payments%rowtype; v_plan public.seller_monetization_plans%rowtype; v_sub public.seller_monetization_subscriptions%rowtype; v_existing public.seller_monetization_subscriptions%rowtype; v_now timestamptz:=now(); v_start timestamptz; v_exp timestamptz; v_credits integer; v_mode text; v_limit integer; v_duration integer; v_topup boolean:=false; v_has_existing boolean:=false;
begin
  if v_actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.seller_monetization_is_manager() then raise exception 'MANAGER_REQUIRED'; end if;
  select * into v_pay from public.seller_monetization_payments where id=p_payment_id for update;
  if not found then raise exception 'PAYMENT_NOT_FOUND'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_pay.seller_id::text,1));
  if v_pay.status='paid' then raise exception 'PAYMENT_ALREADY_CONFIRMED'; end if;
  if v_pay.status not in ('pending','under_review') then raise exception 'PAYMENT_NOT_CONFIRMABLE'; end if;
  if v_pay.method_reference_required and coalesce(nullif(btrim(p_merchant_reference),''),nullif(btrim(v_pay.merchant_reference),'')) is null then raise exception 'REFERENCE_REQUIRED'; end if;
  select * into v_plan from public.seller_monetization_plans where id=v_pay.plan_id;
  if not found then raise exception 'PLAN_UNAVAILABLE'; end if;
  if v_pay.billing_mode_snapshot is null then raise exception 'PAYMENT_TERMS_MISSING'; end if;
  select * into v_existing from public.seller_monetization_subscriptions s where s.seller_id=v_pay.seller_id and s.status='active' and (s.expires_at is null or s.expires_at>v_now) order by coalesce(s.expires_at,'infinity'::timestamptz) desc,s.starts_at desc limit 1 for update;
  v_has_existing:=found;
  if v_has_existing and v_existing.expires_at is null and v_existing.billing_mode=v_pay.billing_mode_snapshot and v_pay.billing_mode_snapshot in ('package','per_product') then
    v_topup:=true;
    v_start:=coalesce(v_existing.starts_at,v_now);
  elsif v_has_existing and v_existing.billing_mode='free' then
    v_start:=v_now;
  elsif v_has_existing then
    if v_existing.expires_at is null then raise exception 'ACTIVE_PLAN_NO_EXPIRY'; end if;
    v_start:=greatest(v_now,v_existing.expires_at);
  else v_start:=v_now; end if;
  v_mode:=v_pay.billing_mode_snapshot; v_limit:=v_pay.product_limit_snapshot; v_duration:=v_pay.duration_days_snapshot;
  v_credits:=coalesce(v_pay.credits_snapshot,case when v_mode='per_product' then 1 else 0 end);
  v_exp:=case when v_duration is null then null else v_start+(v_duration||' days')::interval end;
  update public.seller_monetization_subscriptions set status='expired' where seller_id=v_pay.seller_id and status='active' and (expires_at is null or expires_at<=v_now);
  if v_has_existing and v_existing.billing_mode='free' then
    update public.seller_monetization_subscriptions set status='cancelled' where id=v_existing.id and status='active';
  end if;
  if v_topup then
    update public.seller_monetization_subscriptions set credits_total=credits_total+v_credits,credits_remaining=credits_remaining+v_credits,price_paid_kz=price_paid_kz+v_pay.amount_kz where id=v_existing.id returning * into v_sub;
    v_topup:=true;
  else
    insert into public.seller_monetization_subscriptions(seller_id,plan_id,status,billing_mode,price_paid_kz,product_limit_snapshot,credits_total,credits_remaining,starts_at,expires_at,created_by)
    values(v_pay.seller_id,v_plan.id,'active',v_mode,v_pay.amount_kz,v_limit,v_credits,v_credits,v_start,v_exp,v_actor) returning * into v_sub;
  end if;
  update public.seller_monetization_payments set status='paid',subscription_id=v_sub.id,paid_at=v_now,updated_at=v_now,reviewed_by=v_actor,merchant_reference=coalesce(nullif(btrim(p_merchant_reference),''),merchant_reference),provider_transaction_id=coalesce(nullif(btrim(p_provider_transaction_id),''),provider_transaction_id) where id=v_pay.id;
  insert into public.seller_monetization_audit(actor_id,seller_id,target_type,target_id,action,old_data,new_data)
  values(v_actor,v_pay.seller_id,'payment',v_pay.id,'confirm_payment',to_jsonb(v_pay),to_jsonb(v_pay)||jsonb_build_object('status','paid','subscription_id',v_sub.id));
  return jsonb_build_object('ok',true,'payment_id',v_pay.id,'subscription_id',v_sub.id,'status','paid');
end;$$;
revoke all on function public.seller_monetization_confirm_payment(uuid,text,text) from public,anon;
grant execute on function public.seller_monetization_confirm_payment(uuid,text,text) to authenticated;

create or replace function public.seller_monetization_check_product(p_seller_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_enabled boolean; v_free_limit integer; v_sub public.seller_monetization_subscriptions%rowtype; v_has_sub boolean:=false; v_total integer; v_cap integer;
begin
  if auth.uid() is null then return jsonb_build_object('allowed',false,'reason','AUTH_REQUIRED'); end if;
  if p_seller_id is distinct from auth.uid() and not public.seller_monetization_is_manager() then return jsonb_build_object('allowed',false,'reason','FORBIDDEN'); end if;
  select billing_enabled,free_product_limit into v_enabled,v_free_limit from public.seller_monetization_settings where singleton=true;
  if not coalesce(v_enabled,false) then return jsonb_build_object('allowed',true,'billing_enabled',false); end if;
  if exists(select 1 from public.seller_monetization_exemptions e where e.seller_id=p_seller_id and (e.expires_at is null or e.expires_at>now())) then return jsonb_build_object('allowed',true,'exempt',true); end if;
  select * into v_sub from public.seller_monetization_subscriptions s where s.seller_id=p_seller_id and s.status='active' and s.starts_at<=now() and (s.expires_at is null or s.expires_at>now()) order by s.created_at desc limit 1;
  v_has_sub:=found;
  select count(*) into v_total from public.products p where p.seller_id=p_seller_id and coalesce(p.moderation_status,'')<>'rejected';
  if v_has_sub then
    if v_sub.billing_mode in ('package','per_product') and v_sub.credits_remaining<=0 then return jsonb_build_object('allowed',false,'reason','CREDITS_EXHAUSTED'); end if;
    v_cap:=v_sub.product_limit_snapshot;
    if v_cap is null or v_total<v_cap then return jsonb_build_object('allowed',true,'subscription_id',v_sub.id,'use_credit',v_sub.billing_mode in ('package','per_product')); end if;
    return jsonb_build_object('allowed',false,'reason','PRODUCT_LIMIT','limit',v_cap,'published',v_total);
  end if;
  if v_free_limit is null or v_total<v_free_limit then return jsonb_build_object('allowed',true,'free',true); end if;
  return jsonb_build_object('allowed',false,'reason','PLAN_REQUIRED','limit',v_free_limit,'published',v_total);
end;$$;
revoke all on function public.seller_monetization_check_product(uuid) from public,anon;
grant execute on function public.seller_monetization_check_product(uuid) to authenticated;

create or replace function public.seller_monetization_claim_free_plan(p_plan_id uuid)
returns jsonb language plpgsql security definer set search_path=public,auth,pg_temp as $$
declare v_seller uuid:=auth.uid(); v_plan public.seller_monetization_plans%rowtype; v_sub public.seller_monetization_subscriptions%rowtype; v_now timestamptz:=now();
begin
  if v_seller is null then raise exception 'AUTH_REQUIRED'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_seller::text,1));
  if not exists(select 1 from public.seller_monetization_settings where singleton=true and billing_enabled=true) then raise exception 'BILLING_DISABLED'; end if;
  select * into v_plan from public.seller_monetization_plans where id=p_plan_id and active=true and billing_mode='free' and price_kz=0;
  if not found then raise exception 'FREE_PLAN_UNAVAILABLE'; end if;
  if exists(select 1 from public.seller_monetization_subscriptions where seller_id=v_seller and status='active' and (expires_at is null or expires_at>v_now)) then raise exception 'ACTIVE_PLAN_EXISTS'; end if;
  insert into public.seller_monetization_subscriptions(seller_id,plan_id,status,billing_mode,price_paid_kz,product_limit_snapshot,credits_total,credits_remaining,starts_at,expires_at,created_by)
  values(v_seller,v_plan.id,'active','free',0,v_plan.max_products,0,0,v_now,case when v_plan.duration_days is null then null else v_now+(v_plan.duration_days||' days')::interval end,v_seller) returning * into v_sub;
  insert into public.seller_monetization_audit(actor_id,seller_id,target_type,target_id,action,new_data)
  values(v_seller,v_seller,'subscription',v_sub.id,'claim_free_plan',to_jsonb(v_sub));
  return jsonb_build_object('ok',true,'subscription_id',v_sub.id,'status','active');
end;$$;
revoke all on function public.seller_monetization_claim_free_plan(uuid) from public,anon;
grant execute on function public.seller_monetization_claim_free_plan(uuid) to authenticated;

create or replace function public.seller_monetization_before_product_insert()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_cfg public.seller_monetization_settings%rowtype; v_exempt boolean; v_has_sub boolean:=false; v_sub public.seller_monetization_subscriptions%rowtype; v_total integer;
begin
  if new.seller_id is null then return new; end if;
  select * into v_cfg from public.seller_monetization_settings where singleton=true;
  if not coalesce(v_cfg.billing_enabled,false) then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.seller_id::text,0));
  select exists(select 1 from public.seller_monetization_exemptions e where e.seller_id=new.seller_id and (e.expires_at is null or e.expires_at>now())) into v_exempt;
  if v_exempt then return new; end if;
  select * into v_sub from public.seller_monetization_subscriptions s where s.seller_id=new.seller_id and s.status='active' and s.starts_at<=now() and (s.expires_at is null or s.expires_at>now()) order by s.created_at desc limit 1;
  v_has_sub:=found;
  select count(*) into v_total from public.products p where p.seller_id=new.seller_id and coalesce(p.moderation_status,'')<>'rejected';
  if v_has_sub then
    if v_sub.billing_mode in ('package','per_product') then
      if v_sub.credits_remaining<=0 then raise exception 'SELLER_MONETIZATION_CREDITS_REQUIRED'; end if;
      update public.seller_monetization_subscriptions set credits_remaining=credits_remaining-1 where id=v_sub.id;
    elsif v_sub.product_limit_snapshot is not null and v_total>=v_sub.product_limit_snapshot then
      raise exception 'SELLER_MONETIZATION_LIMIT_REACHED';
    end if;
    return new;
  end if;
  if v_cfg.free_product_limit is not null and v_total>=v_cfg.free_product_limit then raise exception 'SELLER_MONETIZATION_PLAN_REQUIRED'; end if;
  return new;
end;$$;
revoke all on function public.seller_monetization_before_product_insert() from public,anon,authenticated;
drop trigger if exists seller_monetization_product_limit on public.products;
create trigger zzzzzz_seller_monetization_product_limit before insert on public.products for each row execute function public.seller_monetization_before_product_insert();


-- Pedido de pagamento pelo próprio vendedor. O estado começa pendente; não ativa
-- plano nem créditos. A confirmação por gateway só deve ser acrescentada com webhook
-- autenticado e verificação da assinatura do provedor.
alter table public.seller_monetization_payment_methods
  drop constraint if exists seller_monetization_payment_methods_auto_off;
alter table public.seller_monetization_payment_methods
  add constraint seller_monetization_payment_methods_auto_off check (automatic_confirmation=false);

create or replace function public.seller_monetization_admin_close_payment(p_payment_id uuid,p_status text,p_note text)
returns jsonb language plpgsql security definer set search_path=public,auth,pg_temp as $$
declare v_actor uuid:=auth.uid(); v_pay public.seller_monetization_payments%rowtype; v_old jsonb;
begin
  if v_actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.seller_monetization_is_manager() then raise exception 'MANAGER_REQUIRED'; end if;
  if p_status not in ('cancelled','failed','refunded') then raise exception 'INVALID_PAYMENT_STATUS'; end if;
  if nullif(btrim(p_note),'') is null then raise exception 'NOTE_REQUIRED'; end if;
  select * into v_pay from public.seller_monetization_payments where id=p_payment_id for update;
  if not found then raise exception 'PAYMENT_NOT_FOUND'; end if;
  if v_pay.status='paid' and p_status<>'refunded' then raise exception 'PAID_PAYMENT_REQUIRES_REFUND'; end if;
  if v_pay.status<>'paid' and p_status='refunded' then raise exception 'PAYMENT_NOT_PAID'; end if;
  if v_pay.status not in ('pending','under_review','paid') then raise exception 'PAYMENT_ALREADY_CLOSED'; end if;
  v_old:=to_jsonb(v_pay);
  update public.seller_monetization_payments set status=p_status,notes=concat_ws(E'\n',notes,btrim(p_note)),updated_at=now(),reviewed_by=v_actor where id=p_payment_id returning * into v_pay;
  if p_status='refunded' and v_pay.subscription_id is not null then
    update public.seller_monetization_subscriptions set status='refunded' where id=v_pay.subscription_id and status='active';
  end if;
  insert into public.seller_monetization_audit(actor_id,seller_id,target_type,target_id,action,old_data,new_data,note)
  values(v_actor,v_pay.seller_id,'payment',v_pay.id,p_status,v_old,to_jsonb(v_pay),btrim(p_note));
  return jsonb_build_object('ok',true,'payment_id',v_pay.id,'status',v_pay.status);
end;$$;
revoke all on function public.seller_monetization_admin_close_payment(uuid,text,text) from public,anon;
grant execute on function public.seller_monetization_admin_close_payment(uuid,text,text) to authenticated;

create or replace function public.seller_monetization_admin_assign_reference(p_payment_id uuid,p_reference text)
returns jsonb language plpgsql security definer set search_path=public,auth,pg_temp as $$
declare v_actor uuid:=auth.uid(); v_pay public.seller_monetization_payments%rowtype;
begin
  if v_actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.seller_monetization_is_manager() then raise exception 'MANAGER_REQUIRED'; end if;
  if nullif(btrim(p_reference),'') is null then raise exception 'REFERENCE_REQUIRED'; end if;
  select * into v_pay from public.seller_monetization_payments where id=p_payment_id for update;
  if not found or v_pay.status not in ('pending','under_review') then raise exception 'PAYMENT_NOT_PENDING'; end if;
  if not v_pay.method_reference_required then raise exception 'REFERENCE_NOT_REQUIRED'; end if;
  update public.seller_monetization_payments set merchant_reference=btrim(p_reference),notes=coalesce(notes,'')||' Referência atribuída manualmente pelo Manager.',updated_at=now() where id=p_payment_id returning * into v_pay;
  insert into public.seller_monetization_audit(actor_id,seller_id,target_type,target_id,action,new_data)
  values(v_actor,v_pay.seller_id,'payment',v_pay.id,'assign_reference',to_jsonb(v_pay));
  return jsonb_build_object('ok',true,'payment_id',v_pay.id,'reference',v_pay.merchant_reference);
end;$$;
revoke all on function public.seller_monetization_admin_assign_reference(uuid,text) from public,anon;
grant execute on function public.seller_monetization_admin_assign_reference(uuid,text) to authenticated;

create or replace function public.seller_monetization_request_payment(p_plan_id uuid,p_method_id uuid)
returns jsonb language plpgsql security definer set search_path=public,auth,pg_temp as $$
declare v_seller uuid:=auth.uid(); v_plan public.seller_monetization_plans%rowtype; v_method public.seller_monetization_payment_methods%rowtype; v_price numeric(14,2); v_payment public.seller_monetization_payments%rowtype;
begin
  if v_seller is null then raise exception 'AUTH_REQUIRED'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_seller::text,1));
  if not exists(select 1 from public.seller_monetization_settings where singleton=true and billing_enabled=true) then raise exception 'BILLING_DISABLED'; end if;
  if exists(select 1 from public.seller_monetization_payments where seller_id=v_seller and status in ('pending','under_review')) then raise exception 'PAYMENT_ALREADY_PENDING'; end if;
  select * into v_plan from public.seller_monetization_plans where id=p_plan_id and active=true;
  if not found then raise exception 'PLAN_UNAVAILABLE'; end if;
  select * into v_method from public.seller_monetization_payment_methods where id=p_method_id and active=true;
  if not found then raise exception 'PAYMENT_METHOD_UNAVAILABLE'; end if;
  if v_plan.billing_mode='free' or v_plan.price_kz<=0 then raise exception 'FREE_PLAN_NOT_PAYABLE'; end if;
  v_price:=case when v_plan.promotion_price_kz is not null and (v_plan.promotion_starts_at is null or v_plan.promotion_starts_at<=now()) and (v_plan.promotion_ends_at is null or v_plan.promotion_ends_at>now()) then v_plan.promotion_price_kz else v_plan.price_kz end;
  insert into public.seller_monetization_payments(seller_id,plan_id,payment_method_id,method_reference_required,method_instructions,amount_kz,billing_mode_snapshot,product_limit_snapshot,credits_snapshot,duration_days_snapshot,status,notes)
  values(v_seller,v_plan.id,v_method.id,v_method.reference_required,v_method.instructions,v_price,v_plan.billing_mode,v_plan.max_products,case when v_plan.billing_mode='per_product' then 1 else v_plan.credit_quantity end,v_plan.duration_days,'pending',case when v_method.reference_required then 'Aguardar atribuição da referência pelo Manager.' else null end)
  returning * into v_payment;
  insert into public.seller_monetization_audit(actor_id,seller_id,target_type,target_id,action,new_data)
  values(v_seller,v_seller,'payment_request',v_payment.id,'seller_requested_payment',to_jsonb(v_payment));
  return jsonb_build_object('ok',true,'payment_id',v_payment.id,'amount_kz',v_price,'status','pending','method_name',v_method.name,'instructions',v_method.instructions,'reference_required',v_method.reference_required);
end;$$;
revoke all on function public.seller_monetization_request_payment(uuid,uuid) from public,anon;
grant execute on function public.seller_monetization_request_payment(uuid,uuid) to authenticated;

create or replace function public.seller_monetization_admin_summary()
returns jsonb language plpgsql stable security definer set search_path=public,auth,pg_temp as $$
declare v_revenue numeric(16,2); v_by_mode jsonb; v_payers integer; v_active integer; v_expired integer; v_pending integer;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.seller_monetization_is_manager() then raise exception 'MANAGER_REQUIRED'; end if;
  select coalesce(sum(amount_kz),0) into v_revenue from public.seller_monetization_payments where status='paid';
  select coalesce(jsonb_object_agg(billing_mode,total), '{}'::jsonb) into v_by_mode from (
    select coalesce(billing_mode_snapshot,'unknown') as billing_mode,sum(amount_kz) as total
    from public.seller_monetization_payments where status='paid' group by coalesce(billing_mode_snapshot,'unknown')
  ) r;
  select count(distinct seller_id) filter(where status='active' and price_paid_kz>0 and starts_at<=now() and (expires_at is null or expires_at>now())),
         count(*) filter(where status='active' and starts_at<=now() and (expires_at is null or expires_at>now())),
         count(*) filter(where status='expired' or (status='active' and expires_at is not null and expires_at<=now()))
  into v_payers,v_active,v_expired from public.seller_monetization_subscriptions;
  select count(*) into v_pending from public.seller_monetization_payments where status in ('pending','under_review');
  return jsonb_build_object('revenue_kz',v_revenue,'revenue_by_mode',v_by_mode,'paying_sellers',v_payers,'active_subscriptions',v_active,'expired_subscriptions',v_expired,'pending_payments',v_pending);
end;$$;
revoke all on function public.seller_monetization_admin_summary() from public,anon;
grant execute on function public.seller_monetization_admin_summary() to authenticated;

commit;
