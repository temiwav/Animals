-- 0004: role grants — PostgREST requires table-level GRANTs in addition to
-- RLS. Without these, every anon/authenticated request returns 42501
-- "permission denied" even when a policy would allow it. Idempotent (GRANTs
-- may be re-run safely). Row filtering remains entirely RLS-enforced.

grant usage on schema public to anon, authenticated;

-- Anonymous storefront reads — RLS restricts to published/public rows.
grant select on public.animals, public.animal_images, public.breeds,
  public."animalCategories", public.business_settings, public.discounts,
  public.reviews to anon;
grant insert on public.newsletter_subscriptions to anon;

-- Authenticated users — broad grants; every table's RLS policies decide.
grant select, insert, update, delete on
  public.profiles, public.addresses, public.user_lists, public.staff_roles,
  public."animalCategories", public.breeds, public.animals, public.animal_images,
  public.veterinary_providers, public.medical_records, public.medical_documents,
  public.orders, public.order_items, public.order_status_history,
  public.inventory_reservations, public.transactions, public.webhook_events,
  public.deliveries, public.discounts, public.coupons, public.business_settings,
  public.audit_logs, public.newsletter_subscriptions, public.reviews
  to authenticated;

-- RPCs run as SECURITY DEFINER but must be executable by the service key
-- (worker) — service_role already has them; grant explicitly for safety and
-- expose nothing extra to clients (no anon/authenticated execute on rpc_*).
grant execute on function public.rpc_reserve_animal(text, uuid) to service_role;
grant execute on function public.rpc_release_reservation(text, uuid, boolean) to service_role;
grant execute on function public.rpc_expire_reservations() to service_role;
grant execute on function public.rpc_create_order(jsonb) to service_role;
grant execute on function public.rpc_cancel_order(text, uuid, boolean) to service_role;
grant execute on function public.rpc_admin_order_status(text, text, text, text) to service_role;
grant execute on function public.rpc_fulfill_payment(text, text, bigint, text) to service_role;
grant execute on function public.rpc_validate_coupon(text, bigint) to service_role;
grant execute on function public.rpc_set_staff_roles(uuid, text[], uuid) to service_role;
