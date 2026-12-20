# PawMart — Database Design

PostgreSQL on Supabase. All tables live in `public` unless noted; migrations in
`supabase/migrations`. UUIDs via `gen_random_uuid()`; timestamps
`timestamptz default now()`.

## Entity overview

```
auth.users ── profiles ── user_roles ── roles
animal_categories ── breeds ── animals ── animal_images
                                │
        medical_records ──┬── vaccinations
                          ├── veterinary_examinations
                          └── medical_documents (files in private bucket)

profiles ── addresses
carts ── cart_items ──▶ animals          wishlists ── wishlist_items ──▶ animals
orders ── order_items ──▶ animals
orders ── payments ── transactions
orders ── deliveries
discounts / coupons (applied to orders)
reviews, notifications, destination_compliance, audit_logs
```

## Tables

### Identity & RBAC
- `profiles(id pk → auth.users, full_name, phone, avatar_url, created_at, updated_at)`
- `roles(code pk, label)` — seed: `super_admin, store_manager, veterinarian,
  order_manager, finance_manager, delivery_manager, customer`
- `user_roles(user_id pk/fk → profiles, role_code pk/fk → roles, granted_by,
  granted_at)` — composite PK.
- `staff_permissions(user_id pk/fk, permission pk, granted_by, granted_at)` —
  fine-grained capability grants on top of roles.

> **Phase 2 status:** implemented in `supabase/migrations/20261220000100_schema.sql`
> (+ `20261220000200_functions.sql`, `20261220000300_rls.sql`,
> `20261220000400_storage.sql`). Additional tables vs. this design: `animal_attributes`,
> `medications`, `microchip_records`, `discount_rules`, `coupon_redemptions`,
> `newsletter_subscriptions`, `business_settings`; `animals` gained `is_published`,
> `is_demo`, `animal_code`, `dob`-derived age via the `animal_listings` view, and
> statuses `draft/available/reserved/sold/unavailable/archived`.

### Catalogue
- `animal_categories(id, slug unique, name, description, image_url, sort_order,
  is_active)` — seed `dogs`, `cats`; extensible.
- `breeds(id, category_id fk → animal_categories, slug unique, name, origin,
  size_class enum(small|medium|large|giant), temperament text[], care_notes,
  image_url, is_active)`
- `animals(id, animal_code unique human-readable e.g. PM-D-000123, name,
  category_id fk, breed_id fk, dob date, gender enum(male|female),
  weight_kg numeric, colour, size_class, price numeric(12,2) check >=0,
  original_price numeric(12,2), status enum(available|reserved|sold|unavailable|
  under_review), location_country, location_region, location_label,
  description, health_summary, microchip_id, vet_examined_at, is_featured,
  is_bestseller, created_at, updated_at, created_by fk → profiles)`
  - Age derived from `dob` (generated column or view `animal_listings`).
  - Discounted price derived: `price` is effective price; `original_price` set
    when discounted.
- `animal_images(id, animal_id fk → animals on delete cascade, url,
  storage_path, kind enum(image|video), alt, sort_order, is_primary)`

### Medical
- `medical_records(id, animal_id fk unique → animals, notes, verified_status
  enum(pending|verified|rejected), verified_by fk → profiles, verified_at)`
- `vaccinations(id, record_id fk → medical_records, vaccine, administered_on,
  expires_on, batch_number, vet_name)`
- `veterinary_examinations(id, record_id fk, examined_on, vet_name, vet_license,
  clinic, outcome enum(fit|conditional|unfit), notes)`
- `medical_documents(id, record_id fk, doc_type enum(vaccination|deworming|exam|
  lab|certificate|microchip|medication|condition|other), title, storage_path,
  status enum(pending|verified|rejected), customer_visible bool default false,
  uploaded_by fk → profiles, verified_by, verified_at, rejection_reason)`

### Customers & commerce
- `addresses(id, user_id fk → profiles, label, recipient_name, country_code,
  region, street, city, postal_code, landmark, instructions, lat numeric,
  lng numeric, place_id, is_default)`
- `carts(id, user_id fk → profiles null (guest cart via session token),
  session_token, created_at, updated_at)`
- `cart_items(id, cart_id fk → carts on delete cascade, animal_id fk → animals,
  added_at, unique(cart_id, animal_id))`
- `wishlists(id, user_id fk → profiles unique)`;
  `wishlist_items(id, wishlist_id fk, animal_id fk, unique(wishlist_id, animal_id))`
- `orders(id, order_code unique, user_id fk, status enum(pending_payment|
  paid|processing|in_transit|delivered|cancelled|refunded), subtotal,
  discount_total, delivery_fee, total, currency char(3), payment_method
  enum(bachs|pod), pod_commitment_pct, pod_commitment_amount, pod_balance,
  delivery_method enum(standard|express|pickup), address_id fk, address_snapshot
  jsonb, recipient_name, email, phone, notes, placed_at, paid_at)`
- `order_items(id, order_id fk → orders on delete cascade, animal_id fk,
  animal_code, name, unit_price, discount_amount, final_price)`
- `payments(id, order_id fk, provider enum(bachs|pod_fee|pod_balance), reference
  unique, amount, currency, status enum(initiated|pending|succeeded|failed|
  refunded|partially_refunded), raw jsonb, created_at, updated_at)`
- `transactions(id, payment_id fk, type enum(charge|refund|fee|payout), amount,
  currency, external_ref, raw jsonb)` — append-only ledger.
- `discounts(id, code unique nullable (auto-apply if null), type
  enum(percentage|fixed|bundle|threshold), value numeric, min_spend,
  min_items, applies_to enum(all|category|breed|animal), target_ids uuid[],
  starts_at, ends_at, is_active, max_redemptions, times_redeemed)`
- `coupons` folded into `discounts` where `code` present (single table keeps
  precedence rules simple; admin UI distinguishes).

### Fulfilment & engagement
- `deliveries(id, order_id fk unique, method, status enum(scheduled|preparing|
  in_transit|delivered|failed|returned), carrier, tracking_ref, scheduled_for,
  delivered_at, pod_collected_amount, notes)`
- `reviews(id, animal_id fk, order_item_id fk, user_id fk, rating 1–5 check,
  title, body, status enum(pending|approved|rejected), created_at)`
- `notifications(id, user_id fk, type, title, body, data jsonb, read_at)`
- `destination_compliance(id, country_code, category_id fk, delivery_methods
  text[], required_docs text[], is_enabled, notes)` — gates checkout options.
- `inventory_reservations(id, animal_id fk, ref_type enum(cart|order), ref_id,
  expires_at, released_at)` — enforces single-sale + TTL.
- `audit_logs(id, actor_id fk, action, entity, entity_id, before jsonb,
  after jsonb, ip inet, created_at)` — append-only.
- `webhook_events(id, provider, event_id unique, payload jsonb, processed_at)`
  — idempotent webhook processing.

## Integrity rules

- Partial unique index `animals_one_active_reservation` on
  `inventory_reservations(animal_id) where released_at is null`.
- `order_items.animal_id` unique → an animal can appear on at most one order.
- Money as `numeric(12,2)`; currency ISO on `orders`/`payments`.
- FK deletion: cascade for child media/items; restrict for orders/payments
  (archive instead of delete).
- Indexes: `animals(category_id,status)`, `animals(breed_id)`,
  `animals(price)`, `orders(user_id,placed_at desc)`, `cart_items(animal_id)`,
  `medical_documents(record_id,status)`, `payments(reference)`.

## Views & functions

- `animal_listings` — animals joined to breed/category with computed age and
  primary image; exposed to storefront (RLS: `status in (available,reserved)`).
- `is_staff()`, `has_role(code)` — RLS helper functions (security definer).
- `reserve_animal()`, `release_reservation()`, `expire_reservations()` —
  transactional RPCs used by cart/checkout/cron.
- `apply_discounts(order_id)` — validates discount rules server-side.
