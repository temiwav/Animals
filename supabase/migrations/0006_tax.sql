-- 0006: configurable tax + reservation window (Phase P admin settings).
-- Tax is validated + applied server-side inside rpc_create_order — the client
-- never supplies the rate. Settings live in business_settings:
--   taxSettings   = { enabled: boolean, ratePct: number, label: string }
--   orderSettings = { reservationMinutes: int, cancellationWindowHours: int,
--                     cancellationPolicy: text }

alter table public.orders add column if not exists "taxCents" bigint not null default 0;

create or replace function public.rpc_create_order(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := (p->>'customerId')::uuid;
  animal_ids text[] := array(select jsonb_array_elements_text(p->'animalIds'));
  delivery_method text := coalesce(p->>'deliveryMethod', 'standard');
  payment_method text := coalesce(p->>'paymentMethod', 'bachs');
  fees jsonb; taxset jsonb; oset jsonb; subtotal bigint := 0; discount bigint := 0; tax bigint := 0; total bigint;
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
  select data into taxset from public.business_settings where id = 'taxSettings';
  select data into oset from public.business_settings where id = 'orderSettings';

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

  -- Tax: configurable, server-calculated on the discounted merchandise amount.
  if coalesce((taxset->>'enabled')::boolean, false) then
    tax := round((subtotal - discount) * coalesce((taxset->>'ratePct')::numeric, 0) / 100);
  end if;

  total := subtotal - discount + tax + case delivery_method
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
    'deliveryFeeCents', total - subtotal + discount - tax, 'taxCents', tax, 'totalCents', total);

  insert into public.orders (id, "orderCode", "customerId", status, "paymentStatus",
      "subtotalCents", "discountCents", "taxCents", "deliveryFeeCents", "totalCents", currency,
      "paymentMethod", "deliveryMethod", "podCommitmentPct", "podCommitmentCents",
      "podBalanceCents", "recipientName", email, phone, notes, "deliveryAddress",
      "couponCode", "idempotencyKey", "placedAt", summary)
    values (order_id, order_code, uid, 'pending_payment', 'unpaid',
      subtotal, discount, tax, total - subtotal + discount - tax, total, 'USD',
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
              now(), now() + make_interval(mins => coalesce((oset->>'reservationMinutes')::int, 60)));
    update public.animals set status = 'reserved' where id = a.id;
  end loop;

  return summary;
end $$;

