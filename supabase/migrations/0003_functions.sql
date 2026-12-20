-- PawMart — atomic business operations (Supabase migration 0003).
-- Called only by the Cloudflare Worker via the service-role key.
-- SECURITY DEFINER so they bypass RLS; they do their own validation and run
-- in a single transaction (a function call is atomic — failure rolls back all).

create or replace function public.pg_err(p_code int, p_msg text)
returns void language plpgsql as $$
begin raise exception '%', p_msg using errcode = 'P0001', detail = p_code; end $$;

-- --------------------------------------------------------- reserve animal
create or replace function public.rpc_reserve_animal(p_animal_id text, p_customer uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a public.animals%rowtype;
  r_id text;
  exp timestamptz := now() + interval '30 minutes';
begin
  select * into a from public.animals where id = p_animal_id for update;
  if not found then perform public.pg_err(404, 'Animal not found.'); end if;
  if a.status <> 'available' or a.published is not true then
    perform public.pg_err(409, 'Animal is ' || a.status || '.');
  end if;
  if exists (select 1 from public.inventory_reservations
             where "animalId" = p_animal_id and status = 'active') then
    perform public.pg_err(409, 'Animal already reserved.');
  end if;
  r_id := replace(gen_random_uuid()::text, '-', '');
  insert into public.inventory_reservations
    (id, "animalId", "customerId", "orderId", status, "createdAt", "expiresAt")
  values (r_id, p_animal_id, p_customer, null, 'active', now(), exp);
  update public.animals set status = 'reserved' where id = p_animal_id;
  return jsonb_build_object('reservationId', r_id, 'expiresAt', exp);
end $$;

-- ------------------------------------------------------- release reservation
create or replace function public.rpc_release_reservation(
  p_reservation_id text, p_uid uuid, p_staff boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r public.inventory_reservations%rowtype;
begin
  select * into r from public.inventory_reservations where id = p_reservation_id for update;
  if not found or r.status <> 'active' then return; end if;
  if r."customerId" <> p_uid and not p_staff then
    perform public.pg_err(403, 'Not your reservation.');
  end if;
  update public.inventory_reservations set status = 'released', "releasedAt" = now() where id = r.id;
  update public.animals set status = 'available' where id = r."animalId" and status = 'reserved';
end $$;

-- ------------------------------------------------------- expire reservations
create or replace function public.rpc_expire_reservations()
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.animals a set status = 'available'
    from public.inventory_reservations r
    where r."animalId" = a.id and r.status = 'active' and r."expiresAt" < now()
      and a.status = 'reserved';
  update public.inventory_reservations set status = 'expired', "releasedAt" = now()
    where status = 'active' and "expiresAt" < now();
  get diagnostics n = row_count;
  return n;
end $$;

-- ------------------------------------------------------------- create order
create or replace function public.rpc_create_order(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := (p->>'customerId')::uuid;
  animal_ids text[] := array(select jsonb_array_elements_text(p->'animalIds'));
  delivery_method text := coalesce(p->>'deliveryMethod', 'standard');
  payment_method text := coalesce(p->>'paymentMethod', 'bachs');
  fees jsonb; subtotal bigint := 0; discount bigint := 0; total bigint;
  a record; c record; x record;
  order_id text := replace(gen_random_uuid()::text, '-', '');
  order_code text := 'PM-ORD-' || upper(to_hex(extract(epoch from now())::bigint));
  pod_pct numeric; pod_fee bigint; pod_bal bigint;
  item_ids text[] := '{}';
  summary jsonb;
begin
  -- Idempotency: same key → return the original summary.
  if p->>'idempotencyKey' is not null then
    select o.summary into summary from public.orders o
      where o."idempotencyKey" = p->>'idempotencyKey' limit 1;
    if found then return summary; end if;
  end if;

  -- Delivery fee from business settings (never client input).
  select data into fees from public.business_settings where id = 'deliveryFees';
  fees := coalesce(fees, '{"standardFeeCents":4900,"expressMultiplier":2,"pickupFeeCents":0}'::jsonb);

  -- Lock + price animals server-side.
  for a in select * from public.animals where id = any(animal_ids) for update loop
    if a.status <> 'available' or a.published is not true then
      perform public.pg_err(409, coalesce(a."animalCode", a.id) || ' is not available.');
    end if;
    subtotal := subtotal + a."priceCents";
    item_ids := item_ids || a.id;
  end loop;
  if cardinality(item_ids) <> cardinality(animal_ids) then
    perform public.pg_err(404, 'Animal not found.');
  end if;

  -- Coupon.
  if p->>'couponCode' is not null then
    select cp."discountId" as did, d.type, d.value, d."minSpendCents" into c
      from public.coupons cp join public.discounts d on d.id = cp."discountId"
      where cp.code = upper(p->>'couponCode') and cp.active and d.active limit 1;
    if not found then perform public.pg_err(409, 'Invalid or expired coupon.'); end if;
    if c."minSpendCents" is not null and subtotal < c."minSpendCents" then
      perform public.pg_err(409, 'Coupon minimum spend not met.');
    end if;
    discount := discount + case when c.type = 'percentage'
      then round(subtotal * c.value / 100)
      else least(c.value, subtotal) end;
  end if;

  -- Auto discounts.
  for x in select * from public.discounts where active and "appliesTo" = 'all' loop
    if x."minSpendCents" is not null and subtotal < x."minSpendCents" then continue; end if;
    if x."minItems" is not null and cardinality(animal_ids) < x."minItems" then continue; end if;
    if x."maxRedemptions" is not null and x."timesRedeemed" >= x."maxRedemptions" then continue; end if;
    discount := discount + case when x.type = 'percentage'
      then round(subtotal * x.value / 100) else least(x.value, subtotal) end;
  end loop;
  discount := least(discount, subtotal);

  total := subtotal - discount + case delivery_method
    when 'express' then (fees->>'standardFeeCents')::bigint * (fees->>'expressMultiplier')::numeric
    when 'pickup'  then (fees->>'pickupFeeCents')::bigint
    else (fees->>'standardFeeCents')::bigint end;
  total := total::bigint;

  if payment_method = 'pod' then
    select coalesce((data->>'value')::numeric, 20) into pod_pct
      from public.business_settings where id = 'podCommitmentPct';
    pod_pct := coalesce(pod_pct, 20);
    pod_fee := round(total * pod_pct / 100);
    pod_bal := total - pod_fee;
  end if;

  summary := jsonb_build_object('orderId', order_id, 'orderCode', order_code,
    'subtotalCents', subtotal, 'discountCents', discount,
    'deliveryFeeCents', total - subtotal + discount, 'totalCents', total);

  insert into public.orders (id, "orderCode", "customerId", status, "paymentStatus",
      "subtotalCents", "discountCents", "deliveryFeeCents", "totalCents", currency,
      "paymentMethod", "deliveryMethod", "podCommitmentPct", "podCommitmentCents",
      "podBalanceCents", "recipientName", email, phone, notes, "deliveryAddress",
      "couponCode", "idempotencyKey", "placedAt", summary)
    values (order_id, order_code, uid, 'pending_payment', 'unpaid',
      subtotal, discount, total - subtotal + discount, total, 'USD',
      payment_method, delivery_method, pod_pct, pod_fee, pod_bal,
      p->>'recipientName', p->>'email', p->>'phone', p->>'notes',
      p->'deliveryAddress', upper(p->>'couponCode'), p->>'idempotencyKey', now(), summary);

  for a in select * from public.animals where id = any(animal_ids) loop
    insert into public.order_items (id, "orderId", "animalId", "animalCode", name,
        "unitPriceCents", "finalPriceCents")
      values (replace(gen_random_uuid()::text,'-',''), order_id, a.id, a."animalCode",
              a.name, a."priceCents", a."priceCents");
    insert into public.inventory_reservations (id, "animalId", "customerId", "orderId",
        status, "createdAt", "expiresAt")
      values (replace(gen_random_uuid()::text,'-',''), a.id, uid, order_id, 'active',
              now(), now() + interval '60 minutes');
    update public.animals set status = 'reserved' where id = a.id;
  end loop;

  return summary;
end $$;

-- ------------------------------------------------------------- cancel order
create or replace function public.rpc_cancel_order(p_order_id text, p_uid uuid, p_staff boolean)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype; i record;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found then perform public.pg_err(404, 'Order not found.'); end if;
  if o."customerId" <> p_uid and not p_staff then
    perform public.pg_err(403, 'Not your order.');
  end if;
  if o.status in ('delivered','cancelled','refunded') then
    perform public.pg_err(409, 'Cannot cancel order in status ' || o.status || '.');
  end if;
  update public.orders set status = 'cancelled', "cancelledAt" = now() where id = o.id;
  insert into public.order_status_history (id, "orderId", "from", "to", "by", "at")
    values (replace(gen_random_uuid()::text,'-',''), o.id, o.status, 'cancelled', p_uid::text, now());
  for i in select * from public.order_items where "orderId" = o.id loop
    update public.animals set status = 'available' where id = i."animalId" and status = 'reserved';
  end loop;
  update public.inventory_reservations set status = 'released', "releasedAt" = now()
    where "orderId" = o.id and status = 'active';
end $$;

-- ------------------------------------------------- admin order status change
create or replace function public.rpc_admin_order_status(
  p_order_id text, p_to text, p_by text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype; i record;
  allowed jsonb := '{"pending_payment":["cancelled"],"confirmed":["processing","cancelled"],"processing":["shipped","cancelled"],"shipped":["delivered"]}'::jsonb;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found then perform public.pg_err(404, 'Order not found.'); end if;
  if not (allowed->o.status ? p_to) then
    perform public.pg_err(409, 'Cannot move order from ' || o.status || ' to ' || p_to || '.');
  end if;
  update public.orders set status = p_to where id = o.id;
  insert into public.order_status_history (id, "orderId", "from", "to", "by", note, "at")
    values (replace(gen_random_uuid()::text,'-',''), o.id, o.status, p_to, p_by, p_note, now());
  if p_to = 'cancelled' then
    for i in select * from public.order_items where "orderId" = o.id loop
      update public.animals set status = 'available' where id = i."animalId" and status = 'reserved';
    end loop;
    update public.inventory_reservations set status = 'released', "releasedAt" = now()
      where "orderId" = o.id and status = 'active';
  end if;
end $$;

-- ------------------------------------------------------- fulfil a payment
-- Idempotent: already-successful transactions return 'already'.
create or replace function public.rpc_fulfill_payment(
  p_tx_id text, p_charge_id text, p_amount_cents bigint, p_event_id text default null)
returns text language plpgsql security definer set search_path = public as $$
declare t public.transactions%rowtype; o public.orders%rowtype; r record;
  paid text;
begin
  select * into t from public.transactions where id = p_tx_id for update;
  if not found then perform public.pg_err(404, 'Transaction not found.'); end if;
  if t."amountCents" <> p_amount_cents then
    perform public.pg_err(409, 'Amount mismatch: expected ' || t."amountCents" || ' cents.');
  end if;
  if t.status = 'successful' then return 'already'; end if;

  select * into o from public.orders where id = t."orderId" for update;
  if not found then perform public.pg_err(404, 'Order not found.'); end if;
  paid := case when t.kind = 'pod_commitment' then 'partially_paid' else 'paid' end;

  update public.transactions set status = 'successful',
      "chargeId" = coalesce(p_charge_id, "chargeId"), "eventId" = p_event_id,
      "verifiedAt" = now()
    where id = t.id;
  update public.orders set "paymentStatus" = paid, status = 'confirmed', "paidAt" = now(),
      "amountPaidCents" = "amountPaidCents" + t."amountCents"
    where id = o.id;
  insert into public.order_status_history (id, "orderId", "from", "to", "by", note, "at")
    values (replace(gen_random_uuid()::text,'-',''), o.id, o.status, 'confirmed',
            'bachs', 'Payment verified (' || t.kind || ')', now());
  for r in select * from public.inventory_reservations
           where "orderId" = o.id and status = 'active' loop
    update public.inventory_reservations set status = 'fulfilled', "updatedAt" = now() where id = r.id;
    update public.animals set status = 'sold' where id = r."animalId";
  end loop;
  return 'fulfilled';
end $$;

-- ------------------------------------------------------ validate a coupon
create or replace function public.rpc_validate_coupon(p_code text, p_subtotal bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record; discount bigint;
begin
  select cp."discountId" as did, d.active as discount_active, d.type, d.value,
         d."minSpendCents"
    into c
    from public.coupons cp join public.discounts d on d.id = cp."discountId"
    where cp.code = upper(p_code) and cp.active limit 1;
  if not found then perform public.pg_err(404, 'Invalid or expired coupon.'); end if;
  if not c.discount_active then perform public.pg_err(409, 'Promotion inactive.'); end if;
  if c."minSpendCents" is not null and p_subtotal < c."minSpendCents" then
    perform public.pg_err(409, 'Minimum spend not met.');
  end if;
  discount := case when c.type = 'percentage'
    then round(p_subtotal * c.value / 100) else least(c.value, p_subtotal) end;
  return jsonb_build_object('discountCents', discount, 'discountId', c.did);
end $$;

-- ----------------------------------------------------- staff role assignment
create or replace function public.rpc_set_staff_roles(p_target uuid, p_roles text[], p_granter uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r text;
begin
  delete from public.staff_roles where user_id = p_target;
  foreach r in array p_roles loop
    insert into public.staff_roles (user_id, role, "grantedBy")
      values (p_target, r, p_granter) on conflict do nothing;
  end loop;
end $$;
