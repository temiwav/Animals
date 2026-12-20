-- PawMart — initial PostgreSQL schema (Supabase migration 0001).
-- Column names intentionally match the previous Firestore field names
-- (camelCase, double-quoted) so the application layer needs no re-mapping.
-- Money is integer minor units (cents) — bigint columns.
-- App-table primary keys are `text` to preserve existing Firestore document
-- IDs during data migration; new rows get app-generated ids.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------- profiles
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  "firstName"   text not null default '',
  "lastName"    text not null default '',
  "displayName" text not null default '',
  email         text not null default '',
  "photoURL"    text,
  "emailVerified" boolean not null default false,
  role          text not null default 'customer' check (role in ('customer','staff')),
  "accountStatus" text not null default 'active' check ("accountStatus" in ('active','suspended','disabled')),
  phone         text,
  "createdAt"   timestamptz not null default now(),
  "updatedAt"   timestamptz not null default now(),
  "lastLoginAt" timestamptz
);

create table public.addresses (
  id          text primary key,
  "userId"    uuid not null references public.profiles(id) on delete cascade,
  label       text not null,
  line1       text not null,
  line2       text,
  city        text not null,
  region      text,
  "postalCode" text not null,
  country     text not null,
  phone       text,
  "isDefault" boolean not null default false,
  "createdAt" timestamptz not null default now()
);
create index addresses_user_idx on public.addresses("userId");

-- cart / wishlist / saved (per-user animal id lists)
create table public.user_lists (
  "userId"    uuid not null references public.profiles(id) on delete cascade,
  kind        text not null check (kind in ('cart','wishlist','saved')),
  "animalId"  text not null,
  "addedAt"   timestamptz not null default now(),
  primary key ("userId", kind, "animalId")
);

-- ------------------------------------------------------------ staff roles
create table public.staff_roles (
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        text not null check (role in
    ('superAdmin','storeManager','veterinarian','orderManager','financeManager','deliveryManager','supportAgent')),
  "grantedBy" uuid,
  "grantedAt" timestamptz not null default now(),
  primary key (user_id, role)
);

-- ------------------------------------------------------------- catalogue
create table public."animalCategories" (
  id          text primary key,
  slug        text not null unique,
  name        text not null,
  description text,
  "sortOrder" int not null default 0
);

create table public.breeds (
  id            text primary key,
  slug          text not null unique,
  name          text not null,
  "categorySlug" text not null,
  "sizeClass"   text,
  origin        text,
  description   text,
  care          text,
  temperament   text[] default '{}',
  "imageUrl"    text,
  active        boolean not null default true,
  "createdAt"   timestamptz not null default now(),
  "updatedAt"   timestamptz not null default now()
);

create table public.animals (
  id            text primary key,
  "animalCode"  text not null unique,
  name          text not null,
  "categorySlug" text not null,
  "categoryId"  text,
  "breedId"     text references public.breeds(id) on delete set null,
  "breedSlug"   text,
  "breedName"   text,
  "dateOfBirth" date,
  gender        text check (gender in ('male','female')),
  "weightKg"    numeric,
  colour        text,
  size          text,
  characteristics text,
  description   text,
  personality   text,
  temperament   text,
  "feedingInfo" text,
  "careRequirements" text,
  "specialNeeds" text,
  "priceCents"  bigint not null check ("priceCents" >= 0),
  "originalPriceCents" bigint,
  currency      text not null default 'USD',
  status        text not null default 'available'
    check (status in ('available','reserved','sold','unavailable','draft','archived')),
  published     boolean not null default false,
  featured      boolean not null default false,
  bestseller    boolean not null default false,
  "isDemo"      boolean not null default false,
  "locationLabel" text,
  "healthSummary" text,
  "medicalVerificationStatus" text default 'pending'
    check ("medicalVerificationStatus" in ('pending','verified','rejected')),
  microchipped  boolean default false,
  vaccinated    boolean default false,
  dewormed      boolean default false,
  "primaryImage" text,
  "breederInfo" text,
  "acquisitionDate" date,
  "internalNotes" text,
  "listedAt"    timestamptz not null default now(),
  "createdAt"   timestamptz not null default now(),
  "updatedAt"   timestamptz not null default now()
);
create index animals_public_idx on public.animals(published, status, "createdAt" desc);
create index animals_cat_idx   on public.animals("categorySlug", "listedAt" desc);
create index animals_breed_idx on public.animals("breedSlug");
create index animals_status_idx on public.animals(status, "listedAt" desc);

create table public.animal_images (
  id          text primary key,
  "animalId"  text not null references public.animals(id) on delete cascade,
  url         text not null,
  alt         text,
  caption     text,
  "sortOrder" int not null default 0,
  "primary"   boolean not null default false,
  source      text,
  attribution text,
  licence     text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index animal_images_animal_idx on public.animal_images("animalId", "sortOrder");

-- --------------------------------------------------------------- medical
create table public.veterinary_providers (
  id        text primary key,
  name      text not null,
  contact   text,
  address   text,
  "registrationNo" text,
  "createdAt" timestamptz not null default now()
);

create table public.medical_records (
  id          text primary key,
  "animalId"  text not null references public.animals(id) on delete cascade,
  "recordType" text not null,
  "examinedAt" date,
  "providerId" text references public.veterinary_providers(id) on delete set null,
  "providerName" text,
  "vetName"   text,
  "vetRegNo"  text,
  findings    text,
  diagnosis   text,
  treatment   text,
  medication  text,
  "vaccineName" text,
  "nextAppointment" date,
  "internalNotes" text,
  status      text not null default 'pending_review'
    check (status in ('not_submitted','pending','pending_review','verified','rejected','expired')),
  "verifiedBy" text,
  "verifiedAt" timestamptz,
  "rejectionReason" text,
  "isDemo"    boolean not null default false,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index medical_records_animal_idx on public.medical_records("animalId", "examinedAt" desc);

create table public.medical_documents (
  id          text primary key,
  "recordId"  text not null references public.medical_records(id) on delete cascade,
  "animalId"  text not null references public.animals(id) on delete cascade,
  storage     text not null default 'cloudinary_authenticated',
  "publicId"  text,
  filename    text,
  bytes       bigint,
  format      text,
  status      text not null default 'pending_review'
    check (status in ('pending_review','verified','rejected')),
  "customerVisible" boolean not null default false,
  "uploadedBy" text,
  "uploadedAt" timestamptz not null default now(),
  "verifiedBy" text,
  "verifiedAt" timestamptz,
  "rejectionReason" text
);
create index medical_documents_record_idx on public.medical_documents("recordId");

-- ---------------------------------------------------------------- orders
create table public.orders (
  id          text primary key,
  "orderCode" text not null unique,
  "customerId" uuid not null references auth.users(id),
  status      text not null default 'pending_payment'
    check (status in ('pending_payment','confirmed','processing','shipped','delivered','cancelled','refunded')),
  "paymentStatus" text not null default 'unpaid'
    check ("paymentStatus" in ('unpaid','paid','partially_paid','refunded','failed')),
  "subtotalCents" bigint not null,
  "discountCents" bigint not null default 0,
  "deliveryFeeCents" bigint not null default 0,
  "totalCents"   bigint not null,
  "amountPaidCents" bigint not null default 0,
  currency      text not null default 'USD',
  "paymentMethod" text not null check ("paymentMethod" in ('bachs','pod')),
  "deliveryMethod" text not null,
  "podCommitmentPct" numeric,
  "podCommitmentCents" bigint,
  "podBalanceCents" bigint,
  "recipientName" text,
  email         text,
  phone         text,
  notes         text,
  "deliveryAddress" jsonb,
  "couponCode"  text,
  "idempotencyKey" text unique,
  "placedAt"    timestamptz not null default now(),
  "paidAt"      timestamptz,
  "cancelledAt" timestamptz,
  "updatedAt"   timestamptz not null default now(),
  summary       jsonb
);
create index orders_customer_idx on public.orders("customerId", "placedAt" desc);
create index orders_status_idx   on public.orders(status, "placedAt" desc);
create index orders_paystatus_idx on public.orders("paymentStatus", "placedAt" desc);

create table public.order_items (
  id          text primary key,
  "orderId"   text not null references public.orders(id) on delete cascade,
  "animalId"  text,
  "animalCode" text,
  name        text,
  "unitPriceCents" bigint,
  "finalPriceCents" bigint
);
create index order_items_order_idx on public.order_items("orderId");

create table public.order_status_history (
  id        text primary key,
  "orderId" text not null references public.orders(id) on delete cascade,
  "from"    text,
  "to"      text not null,
  "by"      text,
  note      text,
  "at"      timestamptz not null default now()
);
create index order_history_order_idx on public.order_status_history("orderId", "at" desc);

create table public.inventory_reservations (
  id          text primary key,
  "animalId"  text not null references public.animals(id),
  "customerId" uuid not null references auth.users(id),
  "orderId"   text references public.orders(id) on delete set null,
  status      text not null default 'active' check (status in ('active','released','expired','fulfilled')),
  "createdAt" timestamptz not null default now(),
  "expiresAt" timestamptz not null,
  "releasedAt" timestamptz,
  "updatedAt" timestamptz
);
create index reservations_animal_idx on public.inventory_reservations("animalId", status);
create index reservations_expiry_idx on public.inventory_reservations(status, "expiresAt");

-- ------------------------------------------------------------- payments
create table public.transactions (
  id          text primary key,
  reference   text not null unique,
  "orderId"   text not null references public.orders(id),
  "orderCode" text,
  "customerId" uuid not null references auth.users(id),
  gateway     text not null default 'bachs',
  "checkoutId" text unique,
  "checkoutUrl" text,
  "chargeId"  text,
  "amountCents" bigint not null,
  currency    text not null default 'USD',
  kind        text not null check (kind in ('full','pod_commitment')),
  status      text not null default 'processing'
    check (status in ('processing','successful','failed','refunded','partially_refunded')),
  "gatewayMeta" jsonb,
  "eventId"   text,
  "refundStatus" text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  "verifiedAt" timestamptz
);
create index transactions_order_idx on public.transactions("orderId", "createdAt" desc);
create index transactions_customer_idx on public.transactions("customerId", "createdAt" desc);
create index transactions_status_idx on public.transactions(status, "createdAt" desc);

create table public.webhook_events (
  id          text primary key,            -- gateway event id (dedupe key)
  type        text not null,
  payload     jsonb,
  "receivedAt" timestamptz not null default now()
);

-- ------------------------------------------------------------- deliveries
create table public.deliveries (
  id          text primary key,
  "orderId"   text not null references public.orders(id),
  "orderCode" text,
  "customerId" uuid references auth.users(id),
  status      text not null default 'pending' check (status in
    ('pending','assigned','dispatched','in_transit','delivered','failed','cancelled')),
  "courierName" text,
  "courierPhone" text,
  "courierCompany" text,
  "trackingRef" text,
  "dispatchedAt" timestamptz,
  "deliveredAt" timestamptz,
  notes       text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index deliveries_order_idx on public.deliveries("orderId");

-- ------------------------------------------------------------- promotions
create table public.discounts (
  id          text primary key,
  name        text,
  type        text not null check (type in ('percentage','fixed')),
  value       numeric not null,
  "minSpendCents" bigint,
  "minItems"  int,
  "maxRedemptions" int,
  "timesRedeemed" int not null default 0,
  "appliesTo" text not null default 'all',
  active      boolean not null default true,
  "createdAt" timestamptz not null default now()
);

create table public.coupons (
  id          text primary key,
  code        text not null unique,
  "discountId" text not null references public.discounts(id),
  active      boolean not null default true,
  "expiresAt" timestamptz,
  "createdAt" timestamptz not null default now()
);

-- -------------------------------------------------------------- settings
create table public.business_settings (
  id        text primary key,          -- e.g. 'deliveryFees','podCommitmentPct'
  data      jsonb not null default '{}',
  "isPublic" boolean not null default true,
  "updatedAt" timestamptz not null default now()
);

-- ------------------------------------------------------------------ misc
create table public.audit_logs (
  id        text primary key,
  uid       text,
  action    text not null,
  collection text,
  "docId"   text,
  meta      jsonb,
  "at"      timestamptz not null default now()
);
create index audit_at_idx on public.audit_logs("at" desc);

create table public.newsletter_subscriptions (
  id          text primary key default gen_random_uuid()::text,
  email       text not null unique,
  "subscribedAt" timestamptz not null default now()
);

create table public.reviews (
  id          text primary key,
  "animalId"  text references public.animals(id) on delete set null,
  "customerId" uuid references auth.users(id),
  rating      int check (rating between 1 and 5),
  "text"      text,
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  "createdAt" timestamptz not null default now(),
  "moderatedAt" timestamptz
);

-- auto-update updatedAt on key tables
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new."updatedAt" := now();
  return new;
end $$;

create trigger t_animals_touch before update on public.animals
  for each row execute function public.touch_updated_at();
create trigger t_orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();
create trigger t_tx_touch before update on public.transactions
  for each row execute function public.touch_updated_at();
create trigger t_profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
