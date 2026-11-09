-- =====================================================================
-- 3W — Vendas entre membros
--  • O vendedor indica a taxa de entrega de cada produto, ou que não entrega
--    (nesse caso combina com o comprador, na conversa, onde se encontram).
--  • Cada encomenda fica ligada ao vendedor e ao comprador:
--    o vendedor vê quem lhe comprou (o seu cliente) e podem conversar.
--
-- Como usar: Supabase → SQL Editor → cola este ficheiro todo → Run.
-- Pode ser corrido mais do que uma vez sem problema.
-- =====================================================================

-- ---------- Produtos: entrega ----------
alter table public.products add column if not exists delivers boolean not null default false;
alter table public.products add column if not exists delivery_fee numeric(12,2) not null default 0;
alter table public.products drop constraint if exists products_delivery_fee_chk;
alter table public.products add constraint products_delivery_fee_chk
  check (delivery_fee >= 0 and delivery_fee <= 1000000);

-- ---------- Encomendas: vendedor, comprador e forma de entrega ----------
alter table public.orders add column if not exists seller_id uuid references auth.users(id) on delete set null;
alter table public.orders add column if not exists seller_username text;
alter table public.orders add column if not exists buyer_id uuid references auth.users(id) on delete set null;
alter table public.orders add column if not exists buyer_name text;
alter table public.orders add column if not exists buyer_phone text;
alter table public.orders add column if not exists delivery_mode text not null default 'entrega';
alter table public.orders add column if not exists delivery_address text;
alter table public.orders drop constraint if exists orders_delivery_mode_chk;
alter table public.orders add constraint orders_delivery_mode_chk
  check (delivery_mode in ('entrega','encontro'));
create index if not exists orders_seller_idx on public.orders(seller_id);
create index if not exists orders_buyer_idx  on public.orders(buyer_id);

-- O comprador é sempre quem está com sessão iniciada; ninguém compra a si próprio.
create or replace function public.orders_preencher_partes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.buyer_id := auth.uid();
    if new.seller_id is not null and new.seller_id = new.buyer_id then
      raise exception 'PROPRIO_PRODUTO: não podes comprar o teu próprio produto';
    end if;
  else
    new.buyer_id := old.buyer_id;
  end if;
  if new.seller_id is not null then
    select c.username into new.seller_username
      from public.customers c where c.auth_user_id = new.seller_id limit 1;
  else
    new.seller_username := null;
  end if;
  return new;
end $$;
drop trigger if exists orders_preencher_partes on public.orders;
create trigger orders_preencher_partes before insert or update on public.orders
  for each row execute function public.orders_preencher_partes();

-- Liga a encomenda ao vendedor do produto (mesmo que a página não o tenha enviado)
-- e impede misturar produtos de vendedores diferentes na mesma encomenda.
create or replace function public.order_items_mesmo_vendedor()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_os uuid; v_ps uuid;
begin
  select o.seller_id into v_os from public.orders o where o.id = new.order_id;
  select p.seller_id into v_ps from public.products p where p.id = new.product_id;
  if v_ps is not null and v_ps = auth.uid() then
    raise exception 'PROPRIO_PRODUTO: não podes comprar o teu próprio produto';
  end if;
  if v_os is null and v_ps is not null then
    update public.orders set seller_id = v_ps where id = new.order_id;
  elsif v_os is not null and v_ps is not null and v_os <> v_ps then
    raise exception 'VENDEDOR_DIFERENTE: cada encomenda é só de um vendedor';
  end if;
  return new;
end $$;
drop trigger if exists order_items_mesmo_vendedor on public.order_items;
create trigger order_items_mesmo_vendedor before insert on public.order_items
  for each row execute function public.order_items_mesmo_vendedor();

-- ---------- Quem pode ver ----------
drop policy if exists "vendedor ve as suas vendas" on public.orders;
create policy "vendedor ve as suas vendas" on public.orders
  for select to authenticated using (seller_id = auth.uid());

drop policy if exists "comprador ve as suas compras" on public.orders;
create policy "comprador ve as suas compras" on public.orders
  for select to authenticated using (buyer_id = auth.uid());

drop policy if exists "ver itens das minhas compras e vendas" on public.order_items;
create policy "ver itens das minhas compras e vendas" on public.order_items
  for select to authenticated using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and (o.seller_id = auth.uid()
             or o.buyer_id = auth.uid()
             or o.customer_id in (select c.id from public.customers c where c.auth_user_id = auth.uid()))
    )
  );

grant select on public.orders to authenticated;
grant select on public.order_items to authenticated;

-- ---------- O vendedor atualiza o estado das suas vendas ----------
create or replace function public.vendedor_estado_encomenda(p_order uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_status not in ('confirmado','em_preparacao','enviado','entregue','cancelado') then
    raise exception 'ESTADO_INVALIDO';
  end if;
  update public.orders set status = p_status
   where id = p_order and seller_id = auth.uid();
  if not found then raise exception 'SEM_PERMISSAO'; end if;
end $$;
revoke all on function public.vendedor_estado_encomenda(uuid, text) from public, anon;
grant execute on function public.vendedor_estado_encomenda(uuid, text) to authenticated;

-- ---------- Limpeza: conta e encomenda de teste usadas para verificar a compra ----------
do $$
declare v_ids uuid[];
begin
  select array_agg(id) into v_ids from auth.users where email like 'lovable.teste.%@example.com';
  if v_ids is not null then
    delete from public.chat_messages where sender_id = any(v_ids) or receiver_id = any(v_ids);
    delete from public.order_items where order_id in (
      select o.id from public.orders o join public.customers c on c.id = o.customer_id
       where c.auth_user_id = any(v_ids));
    delete from public.orders where customer_id in (
      select c.id from public.customers c where c.auth_user_id = any(v_ids));
    delete from public.customers where auth_user_id = any(v_ids);
    delete from auth.users where id = any(v_ids);
  end if;
exception when others then
  raise notice 'Limpeza do teste ignorada: %', sqlerrm;
end $$;

notify pgrst, 'reload schema';
