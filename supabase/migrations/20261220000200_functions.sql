-- PawMart Phase 2 — database functions & inventory safety

-- ---------- role helpers ----------
create or replace function public.has_role(p_role text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from user_roles
    where user_id = auth.uid() and role_code = p_role
  );
$$;

create or replace function public.has_any_role(p_roles text[])
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from user_roles
    where user_id = auth.uid() and role_code = any (p_roles)
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.has_any_role(array[
    'super_admin','store_manager','veterinarian','order_manager','finance_manager','delivery_manager'
  ]);
$$;

-- ---------- audit helper ----------
create or replace function public.audit(p_action text, p_entity text, p_entity_id uuid,
                                      p_before jsonb default null, p_after jsonb default null)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  insert into audit_logs (actor_id, action, entity, entity_id, before, after)
  values (auth.uid(), p_action, p_entity, p_entity_id, p_before, p_after);
end $$;

-- ---------- reservations ----------
-- Reserve an animal. Raises if not available or already actively reserved.
create or replace function public.reserve_animal(
  p_animal_id uuid, p_ref_type text, p_ref_id uuid, p_ttl interval default '30 minutes'
) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_status animal_status_t;
  v_id uuid;
begin
  select status into v_status from animals where id = p_animal_id for update;
  if v_status is null then
    raise exception 'animal_not_found';
  end if;
  if v_status <> 'available' then
    raise exception 'animal_unavailable:%', v_status;
  end if;

  insert into inventory_reservations (animal_id, ref_type, ref_id, expires_at)
  values (p_animal_id, p_ref_type, p_ref_id, now() + p_ttl)
  returning id into v_id;

  update animals set status = 'reserved', updated_at = now() where id = p_animal_id;
  perform public.audit('reserve', 'animals', p_animal_id, null,
                     jsonb_build_object('ref_type', p_ref_type, 'ref_id', p_ref_id));
  return v_id;
exception
  when unique_violation then
    raise exception 'animal_already_reserved';
end $$;

-- Release a reservation (manual cancel).
create or replace function public.release_reservation(p_reservation_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_animal uuid;
begin
  update inventory_reservations set released_at = now()
  where id = p_reservation_id and released_at is null
  returning animal_id into v_animal;

  if v_animal is not null then
    update animals set status = 'available', updated_at = now()
    where id = v_animal and status = 'reserved';
    perform public.audit('release_reservation', 'animals', v_animal);
  end if;
end $$;

-- Expire stale reservations. Intended for pg_cron / scheduled edge function.
create or replace function public.expire_reservations()
returns int
language plpgsql security definer set search_path = public
as $$
declare
  n int;
begin
  with expired as (
    update inventory_reservations r set released_at = now()
    where r.released_at is null and r.expires_at < now()
    returning r.animal_id
  )
  update animals a set status = 'available', updated_at = now()
  from expired e
  where a.id = e.animal_id and a.status = 'reserved';
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- order creation ----------
-- Creates an order atomically from a list of animal ids.
-- Prices are always read from the database — client prices are never trusted.
create or replace function public.create_order(
  p_animal_ids uuid[],
  p_delivery_method delivery_method_t default 'standard',
  p_address_id uuid default null,
  p_recipient_name text default null,
  p_email text default null,
  p_phone text default null,
  p_notes text default null,
  p_payment_method text default 'bachs',
  p_reservation_ttl interval default '60 minutes'
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_order_id uuid := gen_random_uuid();
  v_order_code text;
  v_subtotal numeric(12,2) := 0;
  v_delivery_fee numeric(12,2) := 0;
  v_discount numeric(12,2) := 0;
  v_total numeric(12,2);
  v_animal animals%rowtype;
  v_pct numeric(5,2);
  v_addr jsonb;
begin
  if p_animal_ids is null or array_length(p_animal_ids, 1) is null then
    raise exception 'empty_order';
  end if;

  -- Lock and validate every animal first.
  for v_animal in
    select * from animals where id = any (p_animal_ids) order by id for update
  loop
    if v_animal.status <> 'available' or not v_animal.is_published then
      raise exception 'animal_unavailable:%', v_animal.animal_code;
    end if;
    v_subtotal := v_subtotal + v_animal.price;
  end loop;

  if (select count(*) from unnest(p_animal_ids) x
      left join animals a on a.id = x where a.id is null) > 0 then
    raise exception 'animal_not_found';
  end if;

  -- Automatic (non-coupon) discounts that apply to all items.
  select coalesce(sum(
    case d.type
      when 'percentage' then round(v_subtotal * d.value / 100, 2)
      when 'fixed' then least(d.value, v_subtotal)
      else 0
    end), 0)
  into v_discount
  from discounts d
  where d.is_active
    and d.applies_to = 'all'
    and (d.starts_at is null or d.starts_at <= now())
    and (d.ends_at is null or d.ends_at >= now())
    and (d.min_spend is null or v_subtotal >= d.min_spend)
    and (d.min_items is null or array_length(p_animal_ids, 1) >= d.min_items)
    and (d.max_redemptions is null or d.times_redeemed < d.max_redemptions);
  v_discount := least(v_discount, v_subtotal);

  v_delivery_fee := case p_delivery_method
    when 'standard' then 149 when 'express' then 299 else 0 end;
  v_total := v_subtotal - v_discount + v_delivery_fee;

  if p_address_id is not null then
    select to_jsonb(a) into v_addr from addresses a where a.id = p_address_id;
  end if;

  v_order_code := 'PM-ORD-' || lpad(nextval('order_code_seq')::text, 6, '0');

  insert into orders (id, order_code, user_id, subtotal, discount_total, delivery_fee, total,
    payment_method, delivery_method, address_id, address_snapshot, recipient_name, email, phone, notes,
    pod_commitment_pct, pod_commitment_amount, pod_balance)
  values (
    v_order_id, v_order_code, auth.uid(), v_subtotal, v_discount, v_delivery_fee, v_total,
    p_payment_method, p_delivery_method, p_address_id, v_addr, p_recipient_name, p_email, p_phone, p_notes,
    case when p_payment_method = 'pod'
         then (select (value#>>'{}')::numeric from business_settings where key = 'pod_commitment_pct') end,
    case when p_payment_method = 'pod'
         then round(v_total * coalesce((select (value#>>'{}')::numeric from business_settings where key='pod_commitment_pct'), 20) / 100, 2) end,
    case when p_payment_method = 'pod'
         then v_total - round(v_total * coalesce((select (value#>>'{}')::numeric from business_settings where key='pod_commitment_pct'), 20) / 100, 2) end
  );

  insert into order_items (order_id, animal_id, animal_code, name, unit_price, final_price)
  select v_order_id, a.id, a.animal_code, a.name, a.price, a.price
  from animals a where a.id = any (p_animal_ids);

  insert into inventory_reservations (animal_id, ref_type, ref_id, expires_at)
  select unnest(p_animal_ids), 'order', v_order_id, now() + p_reservation_ttl;

  update animals set status = 'reserved', updated_at = now() where id = any (p_animal_ids);

  perform public.audit('create_order', 'orders', v_order_id, null,
                     jsonb_build_object('order_code', v_order_code, 'total', v_total));

  return jsonb_build_object('order_id', v_order_id, 'order_code', v_order_code,
                            'subtotal', v_subtotal, 'discount', v_discount,
                            'delivery_fee', v_delivery_fee, 'total', v_total);
end $$;

-- sequence for order codes
create sequence if not exists order_code_seq start 1;

-- ---------- medical verification ----------
create or replace function public.verify_medical_document(
  p_document_id uuid, p_approve boolean, p_reason text default null
) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_any_role(array['veterinarian','super_admin','store_manager']) then
    raise exception 'forbidden';
  end if;
  update medical_documents
  set status = case when p_approve then 'verified'::doc_status_t else 'rejected'::doc_status_t end,
      verified_by = auth.uid(), verified_at = now(),
      rejection_reason = case when p_approve then null else p_reason end
  where id = p_document_id;
  perform public.audit(
    case when p_approve then 'verify_medical' else 'reject_medical' end,
    'medical_documents', p_document_id, null,
    jsonb_build_object('reason', p_reason));
end $$;

-- ---------- permissions ----------
-- Lock down sensitive entry points: only authenticated users may call
-- create_order; reservation internals run as definer anyway.
revoke all on function public.create_order(uuid[], delivery_method_t, uuid, text, text, text, text, text, interval) from public;
grant execute on function public.create_order(uuid[], delivery_method_t, uuid, text, text, text, text, text, interval) to authenticated;
revoke all on function public.reserve_animal(uuid, text, uuid, interval) from public;
grant execute on function public.reserve_animal(uuid, text, uuid, interval) to authenticated;
grant execute on function public.expire_reservations() to service_role;
grant execute on function public.verify_medical_document(uuid, boolean, text) to authenticated;
