-- ============================================================================
-- 3W Coins — MIGRAÇÃO MANUAL (não é executada automaticamente por este ficheiro).
-- Antes de aplicar: faça uma cópia/backup da base de dados e reveja o SQL.
-- Este script é idempotente e não apaga dados existentes; execute apenas no
-- projeto pretendido através do SQL Editor do Supabase.
--
-- Supõe o esquema confirmado: profiles, customers, orders, order_items,
-- products, follows, product_reviews, chat_messages. Não redefine checkout:
-- acrescenta apenas os campos e RPCs de suporte para resgate de descontos.
-- ============================================================================

begin;

-- ---------- Encomendas: campos exclusivamente de suporte ao resgate ----------
alter table public.orders add column if not exists coins_discount_code text;
alter table public.orders add column if not exists coins_discount_amount numeric(12,2) not null default 0;

-- ---------- Registos do sistema ----------
create table if not exists public.coins_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  cycle_step smallint not null default 0 check (cycle_step between 0 and 2),
  completed_cycles integer not null default 0 check (completed_cycles >= 0),
  awards_suspended boolean not null default false,
  suspension_note text,
  updated_at timestamptz not null default now()
);
alter table public.coins_wallets add column if not exists awards_suspended boolean not null default false;
alter table public.coins_wallets add column if not exists suspension_note text;

create table if not exists public.coins_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount integer not null check (amount > 0),
  activity_key text not null,
  source_type text not null,
  source_id uuid,
  status text not null default 'pending' check (status in ('pending','investigating','approved','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  evidence jsonb not null default '{}'::jsonb
);
alter table public.coins_requests add column if not exists evidence jsonb not null default '{}'::jsonb;
create unique index if not exists coins_requests_user_activity_uidx
  on public.coins_requests(user_id, activity_key);
create index if not exists coins_requests_status_created_idx
  on public.coins_requests(status, created_at desc);

create table if not exists public.coins_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  delta integer not null check (delta <> 0),
  entry_type text not null check (entry_type in ('grant','consume')),
  request_id uuid references public.coins_requests(id) on delete restrict,
  source_key text not null,
  cycle_word text check (cycle_word in ('WE','WILL','WIN')),
  created_at timestamptz not null default now()
);
alter table public.coins_ledger add column if not exists cycle_word text;
create unique index if not exists coins_ledger_source_uidx on public.coins_ledger(source_key);
create unique index if not exists coins_ledger_request_grant_uidx
  on public.coins_ledger(request_id) where request_id is not null and entry_type = 'grant';
create index if not exists coins_ledger_user_created_idx on public.coins_ledger(user_id, created_at desc);

create table if not exists public.coins_rewards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  cycle_number integer not null check (cycle_number > 0),
  reward_type text check (reward_type in ('product','discount')),
  status text not null default 'unlocked'
    check (status in ('unlocked','assigned','processing','shipped','delivered','active','redeemed','expired','cancelled')),
  product_id uuid references public.products(id) on delete set null,
  product_name text,
  delivery_eta timestamptz,
  tracking_note text,
  discount_percent integer check (discount_percent between 1 and 100),
  eligible_product_ids uuid[],
  discount_code text,
  valid_until timestamptz,
  used_at timestamptz,
  order_id uuid references public.orders(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, cycle_number),
  check ((reward_type <> 'product') or product_id is not null),
  check ((reward_type <> 'discount') or (discount_percent is not null and discount_code is not null))
);
alter table public.coins_rewards add column if not exists product_name text;
create unique index if not exists coins_rewards_discount_code_uidx
  on public.coins_rewards(discount_code) where discount_code is not null;
create index if not exists coins_rewards_user_created_idx on public.coins_rewards(user_id, created_at desc);

create table if not exists public.coins_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  notification_type text not null,
  title text not null,
  body text not null,
  reward_id uuid references public.coins_rewards(id) on delete set null,
  request_id uuid references public.coins_requests(id) on delete set null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists coins_notifications_user_created_idx
  on public.coins_notifications(user_id, created_at desc);

create table if not exists public.coins_referral_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.coins_referrals (
  invited_user_id uuid primary key references auth.users(id) on delete cascade,
  referrer_user_id uuid not null references auth.users(id) on delete cascade,
  referral_code text not null,
  created_at timestamptz not null default now(),
  check (invited_user_id <> referrer_user_id)
);
create index if not exists coins_referrals_referrer_idx on public.coins_referrals(referrer_user_id);

-- Auditoria append-only: cada decisão/alteração administrativa mantém ator,
-- alvo e estado anterior/novo, mesmo que o estado atual do pedido/recompensa mude.
create table if not exists public.coins_admin_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references auth.users(id) on delete restrict,
  target_user_id uuid references auth.users(id) on delete set null,
  target_type text not null,
  target_id uuid not null,
  action text not null,
  old_data jsonb,
  new_data jsonb,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists coins_admin_audit_target_idx
  on public.coins_admin_audit(target_type, target_id, created_at desc);

-- ---------- Acesso: RLS em todas as tabelas criadas ----------
create or replace function public.coins_is_manager()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('admin','gestor')
  );
$$;
revoke all on function public.coins_is_manager() from public, anon;
grant execute on function public.coins_is_manager() to authenticated;

alter table public.coins_wallets enable row level security;
alter table public.coins_requests enable row level security;
alter table public.coins_ledger enable row level security;
alter table public.coins_rewards enable row level security;
alter table public.coins_notifications enable row level security;
alter table public.coins_referral_codes enable row level security;
alter table public.coins_referrals enable row level security;
alter table public.coins_admin_audit enable row level security;

-- Remover concessões diretas herdadas/default e só conceder leitura; escritas
-- ocorrem pelos RPCs/triggers SECURITY DEFINER.
revoke all on public.coins_wallets, public.coins_requests, public.coins_ledger,
  public.coins_rewards, public.coins_notifications, public.coins_referral_codes,
  public.coins_referrals, public.coins_admin_audit from public, anon, authenticated;
grant select on public.coins_wallets, public.coins_requests, public.coins_ledger,
  public.coins_rewards, public.coins_notifications, public.coins_referral_codes,
  public.coins_referrals, public.coins_admin_audit to authenticated;

drop policy if exists coins_wallet_owner_or_manager on public.coins_wallets;
create policy coins_wallet_owner_or_manager on public.coins_wallets for select to authenticated
  using (user_id = auth.uid() or public.coins_is_manager());
drop policy if exists coins_requests_owner_or_manager on public.coins_requests;
create policy coins_requests_owner_or_manager on public.coins_requests for select to authenticated
  using (user_id = auth.uid() or public.coins_is_manager());
drop policy if exists coins_ledger_owner_or_manager on public.coins_ledger;
create policy coins_ledger_owner_or_manager on public.coins_ledger for select to authenticated
  using (user_id = auth.uid() or public.coins_is_manager());
drop policy if exists coins_rewards_owner_or_manager on public.coins_rewards;
create policy coins_rewards_owner_or_manager on public.coins_rewards for select to authenticated
  using (user_id = auth.uid() or public.coins_is_manager());
drop policy if exists coins_notifications_owner_or_manager on public.coins_notifications;
create policy coins_notifications_owner_or_manager on public.coins_notifications for select to authenticated
  using (user_id = auth.uid() or public.coins_is_manager());
drop policy if exists coins_referral_codes_owner_or_manager on public.coins_referral_codes;
create policy coins_referral_codes_owner_or_manager on public.coins_referral_codes for select to authenticated
  using (user_id = auth.uid() or public.coins_is_manager());
drop policy if exists coins_referrals_participant_or_manager on public.coins_referrals;
create policy coins_referrals_participant_or_manager on public.coins_referrals for select to authenticated
  using (invited_user_id = auth.uid() or referrer_user_id = auth.uid() or public.coins_is_manager());
drop policy if exists coins_admin_audit_participant_or_manager on public.coins_admin_audit;
create policy coins_admin_audit_participant_or_manager on public.coins_admin_audit for select to authenticated
  using (target_user_id = auth.uid() or public.coins_is_manager());

-- Impede mutação ou remoção do ledger/auditoria por qualquer caminho SQL comum.
create or replace function public.coins_reject_immutable_change()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  raise exception 'REGISTO_IMUTAVEL';
end;
$$;
revoke all on function public.coins_reject_immutable_change() from public, anon, authenticated;
drop trigger if exists coins_ledger_immutable on public.coins_ledger;
create trigger coins_ledger_immutable before update or delete on public.coins_ledger
  for each row execute function public.coins_reject_immutable_change();
drop trigger if exists coins_audit_immutable on public.coins_admin_audit;
create trigger coins_audit_immutable before update or delete on public.coins_admin_audit
  for each row execute function public.coins_reject_immutable_change();

-- ---------- Funções internas de evento e validação ----------
create or replace function public.coins_queue_request(
  p_user_id uuid, p_activity_key text, p_source_type text, p_source_id uuid, p_amount integer
) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_user_id is null or p_amount is null or p_amount <= 0 then return; end if;
  insert into public.coins_wallets(user_id) values (p_user_id) on conflict (user_id) do nothing;
  insert into public.coins_requests(user_id, activity_key, source_type, source_id, amount, evidence)
  values (p_user_id, p_activity_key, p_source_type, p_source_id, p_amount,
    jsonb_build_object('source_type',p_source_type,'source_id',p_source_id,'automatic_verification',true))
  on conflict (user_id, activity_key) do nothing;
end;
$$;
revoke all on function public.coins_queue_request(uuid,text,text,uuid,integer) from public, anon, authenticated;

create or replace function public.coins_request_source_valid(
  p_user_id uuid, p_source_type text, p_source_id uuid
) returns boolean language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
declare v_count bigint;
begin
  if p_user_id is null then return false; end if;
  if p_source_type = 'buyer_order' then
    return exists (
      select 1 from public.orders o left join public.customers c on c.id = o.customer_id
      where o.id = p_source_id and o.status = 'entregue'
        and coalesce(o.buyer_id, c.auth_user_id) = p_user_id
    );
  elsif p_source_type = 'seller_order' then
    return exists (
      select 1 from public.orders o left join public.customers c on c.id=o.customer_id
      where o.id = p_source_id and o.status = 'entregue'
        and coalesce(o.buyer_id,c.auth_user_id) is distinct from p_user_id
        and (o.seller_id = p_user_id or exists (
          select 1 from public.order_items oi join public.products p on p.id = oi.product_id
          where oi.order_id = o.id and p.seller_id = p_user_id
        ))
    );
  elsif p_source_type = 'approved_product' then
    return exists (select 1 from public.products p where p.id = p_source_id
      and p.seller_id = p_user_id and p.active is true and p.moderation_status = 'approved');
  elsif p_source_type = 'followers_20' then
    select count(distinct f.follower_id) into v_count from public.follows f where f.following_id = p_user_id;
    return v_count >= 20;
  elsif p_source_type = 'verified_reviews_5' then
    select count(distinct r.id) into v_count
    from public.product_reviews r
    join public.customers c on c.id = r.customer_id
    where c.auth_user_id = p_user_id and coalesce(r.hidden,false) is false
      and exists (
        select 1 from public.orders o
        join public.order_items oi on oi.order_id = o.id and oi.product_id = r.product_id
        where o.status = 'entregue'
          and coalesce(o.buyer_id, (select c2.auth_user_id from public.customers c2 where c2.id = o.customer_id)) = c.auth_user_id
      );
    return v_count >= 5;
  elsif p_source_type = 'message_days_3' then
    select count(distinct (m.created_at at time zone 'UTC')::date) into v_count
    from public.chat_messages m
    where m.sender_id = p_user_id and m.receiver_id is not null and m.receiver_id <> p_user_id
      and nullif(btrim(m.body), '') is not null;
    return v_count >= 3;
  elsif p_source_type = 'referral_order' then
    return exists (
      select 1 from public.coins_referrals r
      join public.orders o on o.status = 'entregue'
        and coalesce(o.buyer_id, (select c.auth_user_id from public.customers c where c.id = o.customer_id)) = r.invited_user_id
      where r.referrer_user_id = p_user_id and r.invited_user_id = p_source_id
    );
  end if;
  return false;
end;
$$;
revoke all on function public.coins_request_source_valid(uuid,text,uuid) from public, anon, authenticated;

-- Pedido comprador/vendedor após transição real para entregue. O comprador é
-- buyer_id, com fallback para customers.auth_user_id; seller tem fallback pelos itens.
create or replace function public.coins_on_order_delivered()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_buyer uuid;
  v_seller uuid;
  v_first boolean;
  v_invited uuid;
  v_verified_reviews bigint;
begin
  if new.status is distinct from 'entregue' or old.status is not distinct from 'entregue' then
    return new;
  end if;
  select coalesce(new.buyer_id, c.auth_user_id) into v_buyer
    from (select new.customer_id as customer_id) x left join public.customers c on c.id = x.customer_id;
  v_seller := new.seller_id;
  if v_seller is null then
    select p.seller_id into v_seller from public.order_items oi
      join public.products p on p.id = oi.product_id where oi.order_id = new.id
      order by oi.product_id limit 1;
  end if;
  if v_buyer is not null then
    -- Serializa encomendas simultâneas do mesmo comprador antes de decidir
    -- qual delas é a primeira compra elegível.
    insert into public.coins_wallets(user_id) values(v_buyer) on conflict(user_id) do nothing;
    perform 1 from public.coins_wallets where user_id=v_buyer for update;
    select not exists (
      select 1 from public.orders o left join public.customers c on c.id = o.customer_id
      where o.id <> new.id and o.status = 'entregue'
        and coalesce(o.buyer_id, c.auth_user_id) = v_buyer
    ) into v_first;
    perform public.coins_queue_request(v_buyer, 'buyer_order:' || new.id::text, 'buyer_order', new.id,
      case when v_first then 2 else 1 end);
    -- Reavalia avaliações quando a compra verificada passa a entregue, mesmo
    -- que as cinco avaliações tenham sido publicadas antes dessa confirmação.
    select count(distinct r.id) into v_verified_reviews
    from public.product_reviews r join public.customers c on c.id=r.customer_id
    where c.auth_user_id=v_buyer and coalesce(r.hidden,false) is false
      and exists (
        select 1 from public.orders o join public.order_items oi
          on oi.order_id=o.id and oi.product_id=r.product_id
        where o.status='entregue'
          and coalesce(o.buyer_id,(select c2.auth_user_id from public.customers c2 where c2.id=o.customer_id))=v_buyer
      );
    if v_verified_reviews>=5 then
      perform public.coins_queue_request(v_buyer,'verified_reviews_5','verified_reviews_5',null,2);
    end if;
    select r.invited_user_id into v_invited from public.coins_referrals r
      where r.invited_user_id = v_buyer and r.referrer_user_id is not null;
    if v_invited is not null then
      perform public.coins_queue_request(
        (select r.referrer_user_id from public.coins_referrals r where r.invited_user_id = v_invited),
        'referral_invitee:' || v_invited::text, 'referral_order', v_invited, 2
      );
    end if;
  end if;
  if v_seller is not null and v_seller is distinct from v_buyer then
    perform public.coins_queue_request(v_seller, 'seller_order:' || new.id::text, 'seller_order', new.id, 2);
  end if;
  return new;
end;
$$;
revoke all on function public.coins_on_order_delivered() from public, anon, authenticated;
drop trigger if exists coins_order_delivered_request on public.orders;
create trigger coins_order_delivered_request after update of status on public.orders
  for each row when (new.status = 'entregue' and old.status is distinct from 'entregue')
  execute function public.coins_on_order_delivered();

create or replace function public.coins_on_product_approved()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.active is true and new.moderation_status = 'approved'
     and (tg_op = 'INSERT' or old.active is distinct from true or old.moderation_status is distinct from 'approved') then
    perform public.coins_queue_request(new.seller_id, 'approved_product:' || new.id::text,
      'approved_product', new.id, 5);
  end if;
  return new;
end;
$$;
revoke all on function public.coins_on_product_approved() from public, anon, authenticated;
drop trigger if exists coins_product_approved_request on public.products;
create trigger coins_product_approved_request after insert or update on public.products
  for each row execute function public.coins_on_product_approved();

create or replace function public.coins_on_follow_insert()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_count bigint;
begin
  select count(distinct f.follower_id) into v_count from public.follows f where f.following_id = new.following_id;
  if v_count >= 20 then
    perform public.coins_queue_request(new.following_id, 'followers_20', 'followers_20', null, 1);
  end if;
  return new;
end;
$$;
revoke all on function public.coins_on_follow_insert() from public, anon, authenticated;
drop trigger if exists coins_followers_request on public.follows;
create trigger coins_followers_request after insert on public.follows
  for each row execute function public.coins_on_follow_insert();

create or replace function public.coins_on_review_write()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid; v_count bigint;
begin
  select c.auth_user_id into v_user from public.customers c where c.id = new.customer_id;
  if v_user is null then return new; end if;
  select count(distinct r.id) into v_count
  from public.product_reviews r join public.customers c on c.id = r.customer_id
  where c.auth_user_id = v_user and coalesce(r.hidden,false) is false
    and exists (
      select 1 from public.orders o join public.order_items oi
        on oi.order_id = o.id and oi.product_id = r.product_id
      where o.status = 'entregue'
        and coalesce(o.buyer_id, (select c2.auth_user_id from public.customers c2 where c2.id = o.customer_id)) = c.auth_user_id
    );
  if v_count >= 5 then
    perform public.coins_queue_request(v_user, 'verified_reviews_5', 'verified_reviews_5', null, 2);
  end if;
  return new;
end;
$$;
revoke all on function public.coins_on_review_write() from public, anon, authenticated;
drop trigger if exists coins_verified_reviews_request on public.product_reviews;
create trigger coins_verified_reviews_request after insert or update on public.product_reviews
  for each row execute function public.coins_on_review_write();

create or replace function public.coins_on_message_insert()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_count bigint;
begin
  if new.sender_id is null or new.receiver_id is null or new.receiver_id = new.sender_id
     or nullif(btrim(new.body), '') is null then return new; end if;
  select count(distinct (m.created_at at time zone 'UTC')::date) into v_count
  from public.chat_messages m
  where m.sender_id = new.sender_id and m.receiver_id is not null and m.receiver_id <> m.sender_id
    and nullif(btrim(m.body), '') is not null;
  if v_count >= 3 then
    perform public.coins_queue_request(new.sender_id, 'message_days_3', 'message_days_3', null, 1);
  end if;
  return new;
end;
$$;
revoke all on function public.coins_on_message_insert() from public, anon, authenticated;
drop trigger if exists coins_message_days_request on public.chat_messages;
create trigger coins_message_days_request after insert on public.chat_messages
  for each row execute function public.coins_on_message_insert();

-- Convite indicado na metadata raw_user_meta_data. Não confia em valores de
-- recompensa fornecidos pelo cliente; apenas associa códigos já existentes.
create or replace function public.coins_capture_signup_referral()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_code text; v_owner uuid;
begin
  v_code := upper(nullif(btrim(new.raw_user_meta_data ->> '3w_referral_code'), ''));
  if v_code is null then return new; end if;
  select c.user_id into v_owner from public.coins_referral_codes c where c.code = v_code;
  if v_owner is not null and v_owner <> new.id then
    insert into public.coins_referrals(invited_user_id, referrer_user_id, referral_code)
    values (new.id, v_owner, v_code) on conflict (invited_user_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.coins_capture_signup_referral() from public, anon, authenticated;
drop trigger if exists coins_capture_signup_referral on auth.users;
create trigger coins_capture_signup_referral after insert on auth.users
  for each row execute function public.coins_capture_signup_referral();

-- ---------- RPCs Manager ----------
create or replace function public.coins_admin_decide_request(
  p_request_id uuid, p_decision text, p_note text
) returns jsonb language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare
  v_actor uuid := auth.uid();
  v_req public.coins_requests%rowtype;
  v_wallet public.coins_wallets%rowtype;
  v_old jsonb;
  v_new jsonb;
  v_step integer;
  v_cycles integer;
  v_word text;
  v_reward_id uuid;
  v_manager record;
begin
  if v_actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.coins_is_manager() then raise exception 'MANAGER_REQUIRED'; end if;
  if p_decision not in ('approved','rejected','investigating') then raise exception 'INVALID_DECISION'; end if;
  select * into v_req from public.coins_requests where id = p_request_id for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  if p_decision = 'approved' and exists (
    select 1 from public.coins_wallets w where w.user_id=v_req.user_id and w.awards_suspended
  ) then raise exception 'AWARDS_SUSPENDED'; end if;
  v_old := to_jsonb(v_req);
  if v_req.status = 'approved' and p_decision <> 'approved' then
    raise exception 'APPROVED_REQUEST_IMMUTABLE';
  end if;
  if p_decision = 'approved' and not public.coins_request_source_valid(v_req.user_id, v_req.source_type, v_req.source_id) then
    raise exception 'SOURCE_NOT_VERIFIABLE';
  end if;
  update public.coins_requests set status = p_decision, updated_at = now(),
    reviewed_by = v_actor, reviewed_at = now(), review_note = p_note
  where id = p_request_id returning * into v_req;
  v_new := to_jsonb(v_req);
  insert into public.coins_admin_audit(actor_id,target_user_id,target_type,target_id,action,old_data,new_data,note)
  values (v_actor,v_req.user_id,'request',v_req.id,p_decision,v_old,v_new,p_note);

  if p_decision = 'approved' then
    insert into public.coins_wallets(user_id) values (v_req.user_id) on conflict (user_id) do nothing;
    select * into v_wallet from public.coins_wallets where user_id = v_req.user_id for update;
    if not exists (select 1 from public.coins_ledger l where l.request_id = v_req.id and l.entry_type = 'grant') then
      insert into public.coins_ledger(user_id,delta,entry_type,request_id,source_key)
      values (v_req.user_id,v_req.amount,'grant',v_req.id,'grant:' || v_req.id::text);
      update public.coins_wallets set balance = balance + v_req.amount, updated_at = now()
        where user_id = v_req.user_id returning * into v_wallet;
      insert into public.coins_notifications(user_id,notification_type,title,body,request_id)
      values(v_req.user_id,'coins_awarded','Tostões aprovados',
        format('O Manager aprovou %s %s pela atividade %s.',v_req.amount,
          case when v_req.amount=1 then 'Tostão' else 'Tostões' end,v_req.source_type),v_req.id);
      while v_wallet.balance >= 10 loop
        update public.coins_wallets set balance = balance - 10, updated_at = now()
          where user_id = v_req.user_id returning * into v_wallet;
        v_step := v_wallet.cycle_step + 1;
        v_word := case v_step when 1 then 'WE' when 2 then 'WILL' else 'WIN' end;
        insert into public.coins_ledger(user_id,delta,entry_type,request_id,source_key,cycle_word)
        values (v_req.user_id,-10,'consume',null,'consume:' || v_req.id::text || ':' || gen_random_uuid()::text,v_word);
        v_cycles := v_wallet.completed_cycles;
        if v_step >= 3 then
          v_step := 0;
          v_cycles := v_cycles + 1;
          v_reward_id := null;
          insert into public.coins_rewards(user_id,cycle_number) values (v_req.user_id,v_cycles)
            on conflict (user_id,cycle_number) do nothing returning id into v_reward_id;
          if v_reward_id is not null then
            insert into public.coins_notifications(user_id,notification_type,title,body,reward_id)
            values (v_req.user_id,'reward_unlocked','Recompensa desbloqueada',
              'PARABÉNS! CONSEGUISTE! Conquistaste as três moedas especiais do 3W: WE + WILL + WIN! A tua dedicação foi recompensada. A equipa 3W está a preparar o teu presente especial. Consulta a área de recompensas para acompanhares o estado e a previsão de entrega. Obrigado por fazeres parte da nossa comunidade. WE WILL WIN!',v_reward_id);
            for v_manager in select p.id from public.profiles p where p.role in ('admin','gestor') loop
              insert into public.coins_notifications(user_id,notification_type,title,body,reward_id)
              values (v_manager.id,'reward_unlocked_manager','Nova recompensa desbloqueada',
                'Um utilizador completou um ciclo 3W Coins; atribui a recompensa no painel Manager.',v_reward_id);
            end loop;
          end if;
        end if;
        update public.coins_wallets set cycle_step = v_step, completed_cycles = v_cycles, updated_at = now()
          where user_id = v_req.user_id returning * into v_wallet;
      end loop;
    end if;
  end if;
  return jsonb_build_object('ok',true,'request_id',v_req.id,'status',v_req.status,
    'amount',v_req.amount,'balance',(select w.balance from public.coins_wallets w where w.user_id=v_req.user_id));
end;
$$;
revoke all on function public.coins_admin_decide_request(uuid,text,text) from public, anon;
grant execute on function public.coins_admin_decide_request(uuid,text,text) to authenticated;

create or replace function public.coins_admin_assign_reward(
  p_reward_id uuid, p_reward_type text, p_product_id uuid, p_delivery_eta timestamptz,
  p_discount_percent integer, p_eligible_product_ids uuid[], p_valid_until timestamptz
) returns jsonb language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare v_actor uuid := auth.uid(); v_reward public.coins_rewards%rowtype; v_old jsonb; v_code text;
begin
  if v_actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.coins_is_manager() then raise exception 'MANAGER_REQUIRED'; end if;
  if p_reward_type not in ('product','discount') then raise exception 'INVALID_REWARD_TYPE'; end if;
  if p_reward_type = 'product' and p_product_id is null then raise exception 'PRODUCT_REQUIRED'; end if;
  if p_reward_type = 'discount' and (p_discount_percent is null or p_discount_percent < 1 or p_discount_percent > 100
     or p_valid_until is null or p_valid_until <= now()) then raise exception 'INVALID_DISCOUNT'; end if;
  if p_reward_type = 'discount' and p_eligible_product_ids is not null and cardinality(p_eligible_product_ids)=0 then
    raise exception 'INVALID_ELIGIBLE_PRODUCTS';
  end if;
  if p_reward_type = 'discount' and p_eligible_product_ids is not null and exists (
    select 1 from unnest(p_eligible_product_ids) as eligible(id)
    left join public.products p on p.id=eligible.id and p.active is true
    where p.id is null
  ) then raise exception 'INVALID_ELIGIBLE_PRODUCTS'; end if;
  select * into v_reward from public.coins_rewards where id=p_reward_id for update;
  if not found then raise exception 'REWARD_NOT_FOUND'; end if;
  if v_reward.used_at is not null or v_reward.status <> 'unlocked' or v_reward.reward_type is not null then raise exception 'REWARD_NOT_ASSIGNABLE'; end if;
  v_old := to_jsonb(v_reward);
  if p_reward_type = 'discount' then
    v_code := v_reward.discount_code;
    if v_code is null then
      loop
        v_code := '3W-' || upper(substr(md5(random()::text || clock_timestamp()::text || v_reward.id::text),1,10));
        exit when not exists(select 1 from public.coins_rewards r where r.discount_code=v_code);
      end loop;
    end if;
    update public.coins_rewards set reward_type='discount', status='active', product_id=null,product_name=null,
      delivery_eta=null, discount_percent=p_discount_percent,
      eligible_product_ids=p_eligible_product_ids, discount_code=v_code,
      valid_until=p_valid_until, updated_at=now()
      where id=p_reward_id returning * into v_reward;
  else
    if not exists(select 1 from public.products p where p.id=p_product_id and p.active is true) then raise exception 'PRODUCT_NOT_AVAILABLE'; end if;
    update public.coins_rewards set reward_type='product', status='assigned', product_id=p_product_id,
      product_name=(select p.name from public.products p where p.id=p_product_id),
      delivery_eta=p_delivery_eta, tracking_note=null, discount_percent=null,
      eligible_product_ids=null, discount_code=null, valid_until=null, updated_at=now()
      where id=p_reward_id returning * into v_reward;
  end if;
  insert into public.coins_notifications(user_id,notification_type,title,body,reward_id)
  values(v_reward.user_id,'reward_assigned',
    case when p_reward_type='discount' then 'Desconto 3W disponível' else 'Recompensa preparada' end,
    case when p_reward_type='discount'
      then format('Recebeste %s%% de desconto. Código: %s. Válido até %s.',v_reward.discount_percent,v_reward.discount_code,to_char(v_reward.valid_until,'DD/MM/YYYY'))
      else format('A tua recompensa 3W foi atribuída: %s.%s',coalesce(v_reward.product_name,'presente 3W'),case when v_reward.delivery_eta is null then '' else ' Previsão de entrega: '||to_char(v_reward.delivery_eta,'DD/MM/YYYY')||'.' end)
    end,v_reward.id);
  insert into public.coins_admin_audit(actor_id,target_user_id,target_type,target_id,action,old_data,new_data)
  values(v_actor,v_reward.user_id,'reward',v_reward.id,'assign',v_old,to_jsonb(v_reward));
  return jsonb_build_object('ok',true,'reward_id',v_reward.id,'reward_type',v_reward.reward_type,
    'status',v_reward.status,'discount_code',v_reward.discount_code);
end;
$$;
revoke all on function public.coins_admin_assign_reward(uuid,text,uuid,timestamptz,integer,uuid[],timestamptz) from public, anon;
grant execute on function public.coins_admin_assign_reward(uuid,text,uuid,timestamptz,integer,uuid[],timestamptz) to authenticated;

create or replace function public.coins_admin_update_reward_status(
  p_reward_id uuid, p_status text, p_tracking_note text, p_delivery_eta timestamptz
) returns jsonb language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare v_actor uuid := auth.uid(); v_reward public.coins_rewards%rowtype; v_old jsonb;
begin
  if v_actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.coins_is_manager() then raise exception 'MANAGER_REQUIRED'; end if;
  if p_status not in ('assigned','processing','shipped','delivered','active','expired','cancelled') then raise exception 'INVALID_REWARD_STATUS'; end if;
  select * into v_reward from public.coins_rewards where id=p_reward_id for update;
  if not found then raise exception 'REWARD_NOT_FOUND'; end if;
  if v_reward.used_at is not null then raise exception 'REWARD_ALREADY_USED'; end if;
  if v_reward.reward_type is null then raise exception 'REWARD_NOT_ASSIGNED'; end if;
  if v_reward.reward_type='product' and not (
    (v_reward.status='assigned' and p_status in ('processing','shipped','delivered','cancelled')) or
    (v_reward.status='processing' and p_status in ('shipped','delivered','cancelled')) or
    (v_reward.status='shipped' and p_status in ('delivered','cancelled'))
  ) then raise exception 'INVALID_STATUS_TRANSITION'; end if;
  if v_reward.reward_type='discount' and not (
    v_reward.status='active' and p_status in ('expired','cancelled')
  ) then raise exception 'INVALID_STATUS_TRANSITION'; end if;
  v_old := to_jsonb(v_reward);
  update public.coins_rewards set status=p_status, tracking_note=p_tracking_note,
    delivery_eta=coalesce(p_delivery_eta,delivery_eta), updated_at=now()
    where id=p_reward_id returning * into v_reward;
  insert into public.coins_notifications(user_id,notification_type,title,body,reward_id)
  values(v_reward.user_id,'reward_status',
    case v_reward.status when 'processing' then 'Recompensa em preparação' when 'shipped' then 'Recompensa a caminho' when 'delivered' then 'Recompensa entregue' when 'expired' then 'Desconto expirado' else 'Estado da recompensa atualizado' end,
    format('A tua recompensa 3W está agora no estado: %s.%s%s',v_reward.status,
      case when v_reward.delivery_eta is null then '' else ' Previsão: '||to_char(v_reward.delivery_eta,'DD/MM/YYYY')||'.' end,
      case when nullif(btrim(v_reward.tracking_note),'') is null then '' else ' Nota: '||btrim(v_reward.tracking_note) end),v_reward.id);
  insert into public.coins_admin_audit(actor_id,target_user_id,target_type,target_id,action,old_data,new_data,note)
  values(v_actor,v_reward.user_id,'reward',v_reward.id,'status_update',v_old,to_jsonb(v_reward),p_tracking_note);
  return jsonb_build_object('ok',true,'reward_id',v_reward.id,'status',v_reward.status);
end;
$$;
revoke all on function public.coins_admin_update_reward_status(uuid,text,text,timestamptz) from public, anon;
grant execute on function public.coins_admin_update_reward_status(uuid,text,text,timestamptz) to authenticated;

-- Suspende temporariamente novas atribuições aprovadas; pedidos continuam a
-- ser registados e podem ser investigados antes de reactivar o utilizador.
create or replace function public.coins_admin_set_suspension(
  p_user_id uuid, p_suspended boolean, p_note text
) returns jsonb language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare v_actor uuid := auth.uid(); v_wallet public.coins_wallets%rowtype; v_old jsonb; v_new jsonb;
begin
  if v_actor is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.coins_is_manager() then raise exception 'MANAGER_REQUIRED'; end if;
  if p_user_id is null or p_suspended is null then raise exception 'INVALID_SUSPENSION'; end if;
  insert into public.coins_wallets(user_id) values(p_user_id) on conflict(user_id) do nothing;
  select * into v_wallet from public.coins_wallets where user_id=p_user_id for update;
  v_old := to_jsonb(v_wallet);
  update public.coins_wallets set awards_suspended=p_suspended,
    suspension_note=case when p_suspended then nullif(btrim(p_note),'') else null end,updated_at=now()
    where user_id=p_user_id returning * into v_wallet;
  v_new := to_jsonb(v_wallet);
  insert into public.coins_admin_audit(actor_id,target_user_id,target_type,target_id,action,old_data,new_data,note)
    values(v_actor,p_user_id,'wallet',p_user_id,case when p_suspended then 'suspend_awards' else 'resume_awards' end,v_old,v_new,p_note);
  return jsonb_build_object('ok',true,'user_id',p_user_id,'awards_suspended',v_wallet.awards_suspended);
end;
$$;
revoke all on function public.coins_admin_set_suspension(uuid,boolean,text) from public, anon;
grant execute on function public.coins_admin_set_suspension(uuid,boolean,text) to authenticated;

create or replace function public.coins_manager_summary()
returns jsonb language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
declare v_result jsonb;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.coins_is_manager() then raise exception 'MANAGER_REQUIRED'; end if;
  select jsonb_build_object(
    'participants',(select count(*) from public.coins_wallets),
    'tostoes_atribuidos',(select coalesce(sum(l.delta),0) from public.coins_ledger l where l.entry_type='grant'),
    'we_total',(select coalesce(sum(w.completed_cycles + case when w.cycle_step>=1 then 1 else 0 end),0) from public.coins_wallets w),
    'will_total',(select coalesce(sum(w.completed_cycles + case when w.cycle_step>=2 then 1 else 0 end),0) from public.coins_wallets w),
    'win_total',(select coalesce(sum(w.completed_cycles),0) from public.coins_wallets w),
    'pending_requests',(select count(*) from public.coins_requests r where r.status='pending'),
    'unlocked_rewards',(select count(*) from public.coins_rewards),
    'pending_rewards',(select count(*) from public.coins_rewards r where r.status in ('unlocked','assigned','processing','shipped')),
    'delivered_rewards',(select count(*) from public.coins_rewards r where r.status='delivered')
  ) into v_result;
  return v_result;
end;
$$;
revoke all on function public.coins_manager_summary() from public, anon;
grant execute on function public.coins_manager_summary() to authenticated;

-- ---------- RPCs do utilizador ----------
create or replace function public.coins_get_referral_code()
returns text language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare v_user uuid := auth.uid(); v_code text;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  select code into v_code from public.coins_referral_codes where user_id=v_user;
  if v_code is not null then return v_code; end if;
  loop
    v_code := '3W-' || upper(substr(md5(random()::text || clock_timestamp()::text || v_user::text),1,10));
    begin
      insert into public.coins_referral_codes(user_id,code) values(v_user,v_code);
      return v_code;
    exception when unique_violation then
      select code into v_code from public.coins_referral_codes where user_id=v_user;
      if v_code is not null then return v_code; end if;
    end;
  end loop;
end;
$$;
revoke all on function public.coins_get_referral_code() from public, anon;
grant execute on function public.coins_get_referral_code() to authenticated;

create or replace function public.coins_preview_discount(p_code text)
returns jsonb language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare v_user uuid := auth.uid(); v_reward public.coins_rewards%rowtype;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_reward from public.coins_rewards r
   where r.discount_code=upper(btrim(p_code)) and r.user_id=v_user and r.reward_type='discount';
  if not found then return jsonb_build_object('valid',false,'reason','invalid_code'); end if;
  if v_reward.used_at is not null or v_reward.status <> 'active' then
    return jsonb_build_object('valid',false,'reason','used_or_inactive');
  end if;
  if v_reward.valid_until is null or v_reward.valid_until <= now() then
    return jsonb_build_object('valid',false,'reason','expired');
  end if;
  return jsonb_build_object('valid',true,'discount_percent',v_reward.discount_percent,
    'eligible_product_ids',v_reward.eligible_product_ids,'valid_until',v_reward.valid_until);
end;
$$;
revoke all on function public.coins_preview_discount(text) from public, anon;
grant execute on function public.coins_preview_discount(text) to authenticated;

-- Resgate transacional: bloqueia encomenda e recompensa, calcula desconto apenas
-- sobre linhas de produtos elegíveis, grava code/amount e consome o código uma vez.
create or replace function public.coins_apply_discount_to_order(p_order_id uuid,p_code text)
returns jsonb language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare
  v_user uuid := auth.uid(); v_order record; v_reward public.coins_rewards%rowtype;
  v_subtotal numeric(12,2); v_discount numeric(12,2);
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  select o.id,o.buyer_id,o.customer_id,o.total,o.status,o.coins_discount_code,
    coalesce(o.buyer_id,c.auth_user_id) as effective_buyer
  into v_order from public.orders o left join public.customers c on c.id=o.customer_id
  where o.id=p_order_id for update of o;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_order.effective_buyer is distinct from v_user then raise exception 'ORDER_NOT_OWNED'; end if;
  if v_order.status <> 'recebido' then raise exception 'ORDER_NOT_OPEN_FOR_DISCOUNT'; end if;
  if v_order.coins_discount_code is not null then raise exception 'ORDER_ALREADY_HAS_DISCOUNT'; end if;
  select * into v_reward from public.coins_rewards r
  where r.discount_code=upper(btrim(p_code)) and r.user_id=v_user and r.reward_type='discount'
  for update;
  if not found then raise exception 'INVALID_DISCOUNT_CODE'; end if;
  if v_reward.status <> 'active' or v_reward.used_at is not null then raise exception 'DISCOUNT_USED_OR_INACTIVE'; end if;
  if v_reward.valid_until is null or v_reward.valid_until <= now() then raise exception 'DISCOUNT_EXPIRED'; end if;
  select coalesce(sum(oi.quantity * oi.unit_price),0)::numeric(12,2) into v_subtotal
  from public.order_items oi
  where oi.order_id=p_order_id
    and (v_reward.eligible_product_ids is null or oi.product_id=any(v_reward.eligible_product_ids));
  if v_subtotal <= 0 then raise exception 'NO_ELIGIBLE_SUBTOTAL'; end if;
  v_discount := round(v_subtotal * v_reward.discount_percent / 100.0,2);
  if v_discount <= 0 then raise exception 'ZERO_DISCOUNT'; end if;
  update public.orders set coins_discount_code=v_reward.discount_code,
    coins_discount_amount=v_discount, total=greatest(0,coalesce(total,0)-v_discount)
  where id=p_order_id;
  update public.coins_rewards set used_at=now(),order_id=p_order_id,status='redeemed',updated_at=now()
    where id=v_reward.id;
  return jsonb_build_object('ok',true,'order_id',p_order_id,'code',v_reward.discount_code,
    'eligible_subtotal',v_subtotal,'discount_amount',v_discount,'discount_percent',v_reward.discount_percent);
end;
$$;
revoke all on function public.coins_apply_discount_to_order(uuid,text) from public, anon;
grant execute on function public.coins_apply_discount_to_order(uuid,text) to authenticated;

commit;
