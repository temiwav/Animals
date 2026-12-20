-- PawMart Phase 2 — Row Level Security
-- Default posture: deny everything; grant narrow policies per role.

alter table profiles               enable row level security;
alter table roles                  enable row level security;
alter table user_roles             enable row level security;
alter table staff_permissions      enable row level security;
alter table animal_categories      enable row level security;
alter table breeds                 enable row level security;
alter table animals                enable row level security;
alter table animal_images          enable row level security;
alter table animal_attributes      enable row level security;
alter table medical_records        enable row level security;
alter table vaccinations           enable row level security;
alter table veterinary_examinations enable row level security;
alter table medications            enable row level security;
alter table microchip_records      enable row level security;
alter table medical_documents      enable row level security;
alter table carts                  enable row level security;
alter table cart_items             enable row level security;
alter table wishlists              enable row level security;
alter table wishlist_items         enable row level security;
alter table inventory_reservations enable row level security;
alter table addresses              enable row level security;
alter table orders                 enable row level security;
alter table order_items            enable row level security;
alter table payments               enable row level security;
alter table transactions           enable row level security;
alter table webhook_events         enable row level security;
alter table discounts              enable row level security;
alter table discount_rules         enable row level security;
alter table coupons                enable row level security;
alter table coupon_redemptions     enable row level security;
alter table deliveries             enable row level security;
alter table destination_compliance enable row level security;
alter table reviews                enable row level security;
alter table notifications          enable row level security;
alter table newsletter_subscriptions enable row level security;
alter table business_settings      enable row level security;
alter table audit_logs             enable row level security;

-- ---------- public catalogue ----------
create policy categories_public_read on animal_categories
  for select using (is_active);
create policy breeds_public_read on breeds
  for select using (is_active);
create policy animals_public_read on animals
  for select using (is_published and status in ('available','reserved','sold'));
create policy animal_images_public_read on animal_images
  for select using (
    exists (select 1 from animals a where a.id = animal_id
            and a.is_published and a.status in ('available','reserved','sold')));
create policy animal_attributes_public_read on animal_attributes
  for select using (
    exists (select 1 from animals a where a.id = animal_id and a.is_published));
create policy destination_public_read on destination_compliance
  for select using (is_enabled);
create policy settings_public_read on business_settings
  for select using (is_public);
create policy discounts_public_read on discounts
  for select using (is_active and (starts_at is null or starts_at <= now())
                             and (ends_at is null or ends_at >= now()));
create policy coupons_public_read on coupons
  for select using (is_active);
create policy reviews_public_read on reviews
  for select using (status = 'approved');

-- ---------- staff catalogue/admin ----------
create policy animals_staff_all on animals
  for all using (public.is_staff()) with check (public.is_staff());
create policy breeds_staff_all on breeds
  for all using (public.is_staff()) with check (public.is_staff());
create policy categories_staff_all on animal_categories
  for all using (public.is_staff()) with check (public.is_staff());
create policy animal_images_staff_all on animal_images
  for all using (public.is_staff()) with check (public.is_staff());
create policy animal_attributes_staff_all on animal_attributes
  for all using (public.is_staff()) with check (public.is_staff());
create policy discounts_admin_all on discounts
  for all using (public.has_any_role(array['super_admin','store_manager']))
  with check (public.has_any_role(array['super_admin','store_manager']));
create policy discount_rules_admin_all on discount_rules
  for all using (public.has_any_role(array['super_admin','store_manager']))
  with check (public.has_any_role(array['super_admin','store_manager']));
create policy coupons_admin_all on coupons
  for all using (public.has_any_role(array['super_admin','store_manager']))
  with check (public.has_any_role(array['super_admin','store_manager']));
create policy destination_admin_all on destination_compliance
  for all using (public.has_any_role(array['super_admin','store_manager']))
  with check (public.has_any_role(array['super_admin','store_manager']));
create policy settings_admin_all on business_settings
  for all using (public.has_role('super_admin'))
  with check (public.has_role('super_admin'));

-- ---------- profiles & roles ----------
create policy profiles_self_read on profiles
  for select using (id = auth.uid() or public.is_staff());
create policy profiles_self_update on profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy roles_public_read on roles
  for select using (true);
create policy user_roles_self_read on user_roles
  for select using (user_id = auth.uid() or public.has_role('super_admin'));
create policy user_roles_admin_write on user_roles
  for all using (public.has_role('super_admin'))
  with check (public.has_role('super_admin'));
create policy staff_permissions_admin on staff_permissions
  for all using (public.has_role('super_admin'))
  with check (public.has_role('super_admin'));

-- ---------- carts & wishlists ----------
create policy carts_owner on carts
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy cart_items_owner on cart_items
  for all using (
    exists (select 1 from carts c where c.id = cart_id and c.user_id = auth.uid()))
  with check (
    exists (select 1 from carts c where c.id = cart_id and c.user_id = auth.uid()));
create policy wishlists_owner on wishlists
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy wishlist_items_owner on wishlist_items
  for all using (
    exists (select 1 from wishlists w where w.id = wishlist_id and w.user_id = auth.uid()))
  with check (
    exists (select 1 from wishlists w where w.id = wishlist_id and w.user_id = auth.uid()));

-- ---------- orders & payments ----------
create policy orders_owner_read on orders
  for select using (user_id = auth.uid() or public.is_staff());
-- Orders are created only via create_order() — no direct client insert.
create policy order_items_owner_read on order_items
  for select using (
    exists (select 1 from orders o where o.id = order_id
            and (o.user_id = auth.uid() or public.is_staff())));
create policy payments_owner_read on payments
  for select using (
    exists (select 1 from orders o where o.id = order_id
            and (o.user_id = auth.uid() or public.is_staff())));
create policy transactions_owner_read on transactions
  for select using (
    exists (select 1 from payments p
            join orders o on o.id = p.order_id
            where p.id = payment_id
              and (o.user_id = auth.uid() or public.is_staff())));
create policy deliveries_owner_read on deliveries
  for select using (
    exists (select 1 from orders o where o.id = order_id
            and (o.user_id = auth.uid() or public.is_staff())));
create policy reservations_staff_read on inventory_reservations
  for select using (public.is_staff());
create policy webhook_events_service on webhook_events
  for select using (public.has_any_role(array['super_admin','finance_manager']));

-- ---------- medical ----------
-- Staff & vets see everything; customers see summaries on published animals
-- and full documents only for animals they purchased (and only
-- customer_visible verified documents).
create policy medical_records_staff on medical_records
  for all using (public.has_any_role(array['veterinarian','super_admin','store_manager']))
  with check (public.has_any_role(array['veterinarian','super_admin','store_manager']));
create policy medical_records_customer on medical_records
  for select using (
    exists (select 1 from animals a where a.id = animal_id and a.is_published));
create policy vaccinations_staff on vaccinations
  for all using (public.has_any_role(array['veterinarian','super_admin','store_manager']))
  with check (public.has_any_role(array['veterinarian','super_admin','store_manager']));
create policy vaccinations_customer on vaccinations
  for select using (
    exists (select 1 from medical_records r
            join animals a on a.id = r.animal_id
            where r.id = record_id and a.is_published));
create policy exams_staff on veterinary_examinations
  for all using (public.has_any_role(array['veterinarian','super_admin','store_manager']))
  with check (public.has_any_role(array['veterinarian','super_admin','store_manager']));
create policy exams_customer on veterinary_examinations
  for select using (
    exists (select 1 from medical_records r
            join animals a on a.id = r.animal_id
            where r.id = record_id and a.is_published));
create policy medications_staff on medications
  for all using (public.has_any_role(array['veterinarian','super_admin','store_manager']))
  with check (public.has_any_role(array['veterinarian','super_admin','store_manager']));
create policy microchip_staff on microchip_records
  for all using (public.has_any_role(array['veterinarian','super_admin','store_manager']))
  with check (public.has_any_role(array['veterinarian','super_admin','store_manager']));
create policy medical_documents_staff on medical_documents
  for all using (public.has_any_role(array['veterinarian','super_admin','store_manager']))
  with check (public.has_any_role(array['veterinarian','super_admin','store_manager']));
create policy medical_documents_customer on medical_documents
  for select using (
    status = 'verified' and customer_visible
    and exists (
      select 1 from medical_records r
      join order_items oi on oi.animal_id = r.animal_id
      join orders o on o.id = oi.order_id
      where r.id = record_id and o.user_id = auth.uid()));

-- ---------- addresses ----------
create policy addresses_owner on addresses
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- reviews / notifications / newsletter / audit ----------
create policy reviews_owner_write on reviews
  for insert with check (user_id = auth.uid());
create policy reviews_owner_update on reviews
  for update using (user_id = auth.uid() and status = 'pending')
  with check (user_id = auth.uid());
create policy reviews_staff_all on reviews
  for all using (public.is_staff()) with check (public.is_staff());
create policy notifications_owner on notifications
  for select using (user_id = auth.uid());
create policy notifications_owner_update on notifications
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy newsletter_insert on newsletter_subscriptions
  for insert with check (true);
create policy newsletter_admin_read on newsletter_subscriptions
  for select using (public.has_any_role(array['super_admin','store_manager']));
create policy audit_staff_read on audit_logs
  for select using (public.is_staff());
create policy coupon_redemptions_owner_read on coupon_redemptions
  for select using (user_id = auth.uid() or public.is_staff());
