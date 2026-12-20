-- PawMart — Row Level Security (Supabase migration 0002).
-- Role checks read staff_roles server-side — clients can never set claims.

create or replace function public.has_role(p_role text)
returns boolean language sql stable security definer
set search_path = public as $$
  select exists (select 1 from public.staff_roles where user_id = auth.uid() and role = p_role);
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer
set search_path = public as $$
  select exists (select 1 from public.staff_roles where user_id = auth.uid());
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path = public as $$
  select exists (
    select 1 from public.staff_roles
    where user_id = auth.uid() and role in ('superAdmin','storeManager'));
$$;

-- Customer entitlement for medical docs: owns an order containing the animal.
create or replace function public.purchased_animal(p_animal_id text)
returns boolean language sql stable security definer
set search_path = public as $$
  select exists (
    select 1 from public.orders o
    join public.order_items i on i."orderId" = o.id
    where o."customerId" = auth.uid() and i."animalId" = p_animal_id);
$$;

-- New-auth-user → profile row (service context only; runs as definer).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = public as $$
begin
  insert into public.profiles (id, email, "displayName", "emailVerified")
  values (new.id,
          coalesce(new.email, ''),
          coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', ''),
          new.email_confirmed_at is not null)
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Prevent clients elevating privileged profile fields on themselves.
create or replace function public.guard_profile_privileges()
returns trigger language plpgsql as $$
begin
  if (new."accountStatus" is distinct from old."accountStatus")
     or (new.role is distinct from old.role)
     or (new."emailVerified" is distinct from old."emailVerified") then
    raise exception 'Privileged profile fields are server-managed.';
  end if;
  return new;
end $$;

create trigger t_profiles_guard before update on public.profiles
  for each row
  when (auth.uid() = old.id and not public.is_admin())
  execute function public.guard_profile_privileges();

alter table public.profiles                enable row level security;
alter table public.addresses               enable row level security;
alter table public.user_lists              enable row level security;
alter table public.staff_roles             enable row level security;
alter table public."animalCategories"      enable row level security;
alter table public.breeds                  enable row level security;
alter table public.animals                 enable row level security;
alter table public.animal_images           enable row level security;
alter table public.veterinary_providers    enable row level security;
alter table public.medical_records         enable row level security;
alter table public.medical_documents       enable row level security;
alter table public.orders                  enable row level security;
alter table public.order_items             enable row level security;
alter table public.order_status_history    enable row level security;
alter table public.inventory_reservations  enable row level security;
alter table public.transactions            enable row level security;
alter table public.webhook_events          enable row level security;
alter table public.deliveries              enable row level security;
alter table public.discounts               enable row level security;
alter table public.coupons                 enable row level security;
alter table public.business_settings       enable row level security;
alter table public.audit_logs              enable row level security;
alter table public.newsletter_subscriptions enable row level security;
alter table public.reviews                 enable row level security;

-- -------------------------------------------------------------- profiles
create policy profiles_own_read   on public.profiles for select using (auth.uid() = id or public.is_staff());
create policy profiles_own_update on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy profiles_insert     on public.profiles for insert with check (auth.uid() = id);
create policy profiles_admin_all  on public.profiles for all using (public.is_admin());

create policy addresses_own on public.addresses for all
  using (auth.uid() = "userId") with check (auth.uid() = "userId");

create policy user_lists_own on public.user_lists for all
  using (auth.uid() = "userId") with check (auth.uid() = "userId");

-- Roles: users may READ their own; only the backend (service key bypasses RLS)
-- or the grant script may write — no client write policy at all.
create policy staff_roles_own_read on public.staff_roles for select using (auth.uid() = user_id);
create policy staff_roles_admin_read on public.staff_roles for select using (public.is_admin());

-- ------------------------------------------------------------- catalogue
create policy categories_public on public."animalCategories" for select using (true);
create policy categories_admin  on public."animalCategories" for all using (public.is_admin());

create policy breeds_public on public.breeds for select using (active or public.is_staff());
create policy breeds_admin  on public.breeds for all using (public.is_admin());

create policy animals_public_read on public.animals for select
  using ((published and status in ('available','reserved','sold')) or public.is_staff());
create policy animals_admin_write on public.animals for all using (public.is_admin());

create policy animal_images_public on public.animal_images for select
  using (public.is_staff() or exists (
    select 1 from public.animals a
    where a.id = "animalId" and a.published and a.status in ('available','reserved','sold')));
create policy animal_images_admin on public.animal_images for all using (public.is_admin());

-- --------------------------------------------------------------- medical
create policy vet_providers_staff on public.veterinary_providers for all using (public.is_staff());

create policy medical_records_read on public.medical_records for select
  using (public.is_staff() or public.purchased_animal("animalId"));
create policy medical_records_write on public.medical_records for all
  using (public.has_role('veterinarian') or public.is_admin());

create policy medical_docs_read on public.medical_documents for select
  using (public.is_staff()
         or (status = 'verified' and "customerVisible" and public.purchased_animal("animalId")));
-- writes only via Worker (service key bypasses RLS) — no client write policy.

-- ---------------------------------------------------------------- orders
create policy orders_own_read on public.orders for select
  using (auth.uid() = "customerId" or public.is_staff());
-- No client insert/update/delete — all writes via Worker RPCs.

create policy order_items_read on public.order_items for select
  using (public.is_staff() or exists (
    select 1 from public.orders o where o.id = "orderId" and o."customerId" = auth.uid()));

create policy order_history_read on public.order_status_history for select
  using (public.is_staff() or exists (
    select 1 from public.orders o where o.id = "orderId" and o."customerId" = auth.uid()));

-- reservations: backend-only — no policies at all.

-- ------------------------------------------------------------- payments
create policy transactions_own_read on public.transactions for select
  using (auth.uid() = "customerId" or public.is_staff());
-- writes: backend only. webhook_events: no client policy at all.

-- ------------------------------------------------------------- deliveries
create policy deliveries_read on public.deliveries for select
  using (auth.uid() = "customerId" or public.is_staff());
-- writes: backend only.

-- ------------------------------------------------------------- promotions
create policy discounts_public on public.discounts for select using (active or public.is_staff());
create policy discounts_admin  on public.discounts for all using (public.is_admin());
create policy coupons_admin    on public.coupons for all using (public.is_admin());

-- -------------------------------------------------------------- settings
create policy settings_public_read on public.business_settings for select
  using ("isPublic" or public.is_staff());
create policy settings_admin on public.business_settings for all using (public.is_admin());

-- ------------------------------------------------------------------ misc
create policy audit_staff_read on public.audit_logs for select using (public.is_staff());
-- writes: backend only.

create policy newsletter_insert on public.newsletter_subscriptions for insert with check (true);
create policy newsletter_staff  on public.newsletter_subscriptions for select using (public.is_staff());

create policy reviews_public_read on public.reviews for select using (status = 'approved' or public.is_staff());
create policy reviews_own_insert  on public.reviews for insert with check (auth.uid() = "customerId");
create policy reviews_admin       on public.reviews for all using (public.is_admin());
