-- PawMart Phase 2 — core schema
-- Reversible notes: drop in reverse dependency order; all tables are
-- created with `if not exists` so re-running is safe.

create extension if not exists pgcrypto;

-- ---------- enums ----------
do $$ begin
  create type gender_t       as enum ('male','female');
  create type size_class_t   as enum ('small','medium','large','giant');
  create type animal_status_t as enum ('draft','available','reserved','sold','unavailable','archived');
  create type doc_status_t   as enum ('pending','verified','rejected');
  create type doc_type_t     as enum ('vaccination','deworming','exam','lab','certificate','microchip','medication','condition','other');
  create type order_status_t as enum ('pending_payment','paid','processing','in_transit','delivered','cancelled','refunded');
  create type payment_status_t as enum ('initiated','pending','succeeded','failed','refunded','partially_refunded');
  create type delivery_method_t as enum ('standard','express','pickup');
  create type delivery_status_t as enum ('scheduled','preparing','in_transit','delivered','failed','returned');
  create type review_status_t as enum ('pending','approved','rejected');
  create type discount_type_t as enum ('percentage','fixed','bundle','threshold');
exception when duplicate_object then null; end $$;

-- ---------- identity & RBAC ----------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists roles (
  code text primary key,
  label text not null
);
insert into roles (code, label) values
  ('super_admin','Super Admin'), ('store_manager','Store Manager'),
  ('veterinarian','Veterinarian'), ('order_manager','Order Manager'),
  ('finance_manager','Finance Manager'), ('delivery_manager','Delivery Manager'),
  ('customer','Customer')
on conflict (code) do nothing;

create table if not exists user_roles (
  user_id uuid not null references profiles(id) on delete cascade,
  role_code text not null references roles(code),
  granted_by uuid references profiles(id),
  granted_at timestamptz not null default now(),
  primary key (user_id, role_code)
);

create table if not exists staff_permissions (
  user_id uuid not null references profiles(id) on delete cascade,
  permission text not null,
  granted_by uuid references profiles(id),
  granted_at timestamptz not null default now(),
  primary key (user_id, permission)
);

-- ---------- catalogue ----------
create table if not exists animal_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  image_url text,
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table if not exists breeds (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references animal_categories(id),
  slug text not null unique,
  name text not null,
  origin text,
  size_class size_class_t,
  temperament text[] default '{}',
  care_notes text,
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists animals (
  id uuid primary key default gen_random_uuid(),
  animal_code text not null unique,
  name text not null,
  category_id uuid not null references animal_categories(id),
  breed_id uuid references breeds(id),
  dob date,
  gender gender_t,
  weight_kg numeric(6,2) check (weight_kg is null or weight_kg >= 0),
  colour text,
  size_class size_class_t,
  description text,
  price numeric(12,2) not null check (price >= 0),
  original_price numeric(12,2) check (original_price is null or original_price >= 0),
  status animal_status_t not null default 'draft',
  is_published boolean not null default false,
  is_featured boolean not null default false,
  is_bestseller boolean not null default false,
  is_demo boolean not null default false,
  location_country text,
  location_region text,
  location_label text,
  health_summary text,
  medical_status doc_status_t not null default 'pending',
  microchipped boolean not null default false,
  vaccinated boolean not null default false,
  vet_examined_at timestamptz,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (original_price is null or original_price >= price)
);
create index if not exists animals_category_status_idx on animals (category_id, status);
create index if not exists animals_breed_idx on animals (breed_id);
create index if not exists animals_price_idx on animals (price);
create index if not exists animals_listed_idx on animals (created_at desc);

create table if not exists animal_images (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references animals(id) on delete cascade,
  storage_path text,
  url text,
  kind text not null default 'image' check (kind in ('image','video')),
  alt text,
  sort_order int not null default 0,
  is_primary boolean not null default false
);
create index if not exists animal_images_animal_idx on animal_images (animal_id);

create table if not exists animal_attributes (
  animal_id uuid not null references animals(id) on delete cascade,
  key text not null,
  value text,
  primary key (animal_id, key)
);

-- ---------- medical ----------
create table if not exists medical_records (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null unique references animals(id) on delete cascade,
  notes text,
  status doc_status_t not null default 'pending',
  verified_by uuid references profiles(id),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists vaccinations (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references medical_records(id) on delete cascade,
  vaccine text not null,
  administered_on date,
  expires_on date,
  batch_number text,
  vet_name text
);

create table if not exists veterinary_examinations (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references medical_records(id) on delete cascade,
  examined_on date not null,
  vet_name text,
  vet_license text,
  clinic text,
  outcome text check (outcome in ('fit','conditional','unfit')),
  notes text
);

create table if not exists medications (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references medical_records(id) on delete cascade,
  medication text not null,
  dosage text,
  started_on date,
  ended_on date,
  reason text
);

create table if not exists microchip_records (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references medical_records(id) on delete cascade,
  chip_number text,
  implanted_on date,
  registry text
);

create table if not exists medical_documents (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references medical_records(id) on delete cascade,
  doc_type doc_type_t not null default 'other',
  title text not null,
  storage_path text not null,
  status doc_status_t not null default 'pending',
  customer_visible boolean not null default false,
  uploaded_by uuid references profiles(id),
  verified_by uuid references profiles(id),
  verified_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now()
);
create index if not exists medical_documents_record_idx on medical_documents (record_id, status);

-- ---------- shopping ----------
create table if not exists carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  session_token uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (user_id is not null or session_token is not null)
);

create table if not exists cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references carts(id) on delete cascade,
  animal_id uuid not null references animals(id),
  added_at timestamptz not null default now(),
  unique (cart_id, animal_id)
);

create table if not exists wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references profiles(id) on delete cascade
);

create table if not exists wishlist_items (
  id uuid primary key default gen_random_uuid(),
  wishlist_id uuid not null references wishlists(id) on delete cascade,
  animal_id uuid not null references animals(id),
  added_at timestamptz not null default now(),
  unique (wishlist_id, animal_id)
);

-- ---------- orders & inventory ----------
create table if not exists inventory_reservations (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references animals(id),
  ref_type text not null check (ref_type in ('cart','order')),
  ref_id uuid not null,
  expires_at timestamptz not null,
  released_at timestamptz,
  created_at timestamptz not null default now()
);
-- One active reservation per animal — the single-sale guarantee.
create unique index if not exists one_active_reservation_per_animal
  on inventory_reservations (animal_id) where released_at is null;
create index if not exists reservations_expiry_idx on inventory_reservations (expires_at) where released_at is null;

create table if not exists addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  label text,
  recipient_name text,
  country_code text,
  region text,
  street text,
  city text,
  postal_code text,
  landmark text,
  instructions text,
  lat numeric(10,7),
  lng numeric(10,7),
  place_id text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists addresses_user_idx on addresses (user_id);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  user_id uuid references profiles(id),
  status order_status_t not null default 'pending_payment',
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  discount_total numeric(12,2) not null default 0 check (discount_total >= 0),
  delivery_fee numeric(12,2) not null default 0 check (delivery_fee >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  currency char(3) not null default 'USD',
  payment_method text check (payment_method in ('bachs','pod')),
  pod_commitment_pct numeric(5,2),
  pod_commitment_amount numeric(12,2),
  pod_balance numeric(12,2),
  delivery_method delivery_method_t,
  address_id uuid references addresses(id),
  address_snapshot jsonb,
  recipient_name text,
  email text,
  phone text,
  notes text,
  placed_at timestamptz not null default now(),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists orders_user_idx on orders (user_id, placed_at desc);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  animal_id uuid not null references animals(id),
  animal_code text not null,
  name text not null,
  unit_price numeric(12,2) not null,
  discount_amount numeric(12,2) not null default 0,
  final_price numeric(12,2) not null
);
-- An animal can appear on at most one order — prevents duplicate sale.
create unique index if not exists order_items_animal_once on order_items (animal_id);
create index if not exists order_items_order_idx on order_items (order_id);

-- ---------- payments ----------
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id),
  provider text not null check (provider in ('bachs','pod_fee','pod_balance')),
  reference text not null unique,
  amount numeric(12,2) not null check (amount >= 0),
  currency char(3) not null default 'USD',
  status payment_status_t not null default 'initiated',
  raw jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists transactions (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id),
  type text not null check (type in ('charge','refund','fee','payout')),
  amount numeric(12,2) not null,
  currency char(3) not null default 'USD',
  external_ref text,
  raw jsonb,
  created_at timestamptz not null default now()
);
create index if not exists transactions_payment_idx on transactions (payment_id);

create table if not exists webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null unique,
  payload jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- promotions ----------
create table if not exists discounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type discount_type_t not null,
  value numeric(12,2) not null default 0,
  min_spend numeric(12,2),
  min_items int,
  applies_to text not null default 'all' check (applies_to in ('all','category','breed','animal')),
  target_ids uuid[] default '{}',
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  max_redemptions int,
  times_redeemed int not null default 0
);

create table if not exists discount_rules (
  id uuid primary key default gen_random_uuid(),
  discount_id uuid not null references discounts(id) on delete cascade,
  rule jsonb not null
);

create table if not exists coupons (
  id uuid primary key default gen_random_uuid(),
  discount_id uuid not null references discounts(id) on delete cascade,
  code text not null unique,
  is_active boolean not null default true,
  max_redemptions int,
  times_redeemed int not null default 0
);

create table if not exists coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references coupons(id),
  order_id uuid references orders(id),
  user_id uuid references profiles(id),
  redeemed_at timestamptz not null default now()
);

-- ---------- delivery ----------
create table if not exists deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders(id),
  method delivery_method_t,
  status delivery_status_t not null default 'scheduled',
  carrier text,
  tracking_ref text,
  scheduled_for timestamptz,
  delivered_at timestamptz,
  pod_collected_amount numeric(12,2),
  notes text
);

create table if not exists destination_compliance (
  id uuid primary key default gen_random_uuid(),
  country_code text not null,
  category_id uuid references animal_categories(id),
  delivery_methods delivery_method_t[] default '{standard}',
  required_docs text[] default '{}',
  is_enabled boolean not null default false,
  notes text,
  unique (country_code, category_id)
);

-- ---------- engagement & ops ----------
create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references animals(id) on delete cascade,
  order_item_id uuid references order_items(id),
  user_id uuid references profiles(id),
  rating int not null check (rating between 1 and 5),
  title text,
  body text,
  status review_status_t not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  type text,
  title text,
  body text,
  data jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications (user_id, read_at);

create table if not exists newsletter_subscriptions (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  subscribed_at timestamptz not null default now(),
  unsubscribed_at timestamptz
);

create table if not exists business_settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into business_settings (key, value, is_public) values
  ('pod_commitment_pct', '20', true),
  ('reservation_ttl_minutes', '60', false),
  ('announcement_message', '"Free delivery on eligible animal purchases"', true)
on conflict (key) do nothing;

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles(id),
  action text not null,
  entity text,
  entity_id uuid,
  before jsonb,
  after jsonb,
  ip inet,
  created_at timestamptz not null default now()
);

-- ---------- profile bootstrap trigger ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role_code) values (new.id, 'customer')
  on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- storefront listing view ----------
create or replace view public.animal_listings as
select
  a.id, a.animal_code, a.name, a.price, a.original_price, a.status,
  a.is_featured, a.is_bestseller, a.location_label, a.health_summary,
  a.gender, a.weight_kg, a.colour, a.size_class, a.dob,
  (extract(year from age(now()::date, a.dob)) * 12 + extract(month from age(now()::date, a.dob)))::int as age_months,
  a.medical_status, a.microchipped, a.vaccinated, a.description,
  c.slug as category_slug, c.name as category_name,
  b.slug as breed_slug, b.name as breed_name, b.origin as breed_origin,
  (select url from animal_images i where i.animal_id = a.id and i.kind = 'image'
     order by i.is_primary desc, i.sort_order limit 1) as primary_image,
  a.created_at as listed_at
from animals a
join animal_categories c on c.id = a.category_id
left join breeds b on b.id = a.breed_id
where a.is_published and a.status in ('available','reserved','sold');
