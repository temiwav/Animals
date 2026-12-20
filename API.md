# PawMart — API Surface

## A. Data API (PostgREST, RLS-governed)

Standard Supabase client calls against tables/views in `DATABASE.md`:

| Resource | Notes |
| --- | --- |
| `animal_listings` (view) | Storefront browse; filters: `category_id`, `breed_id`, `gender`, `size_class`, `price` range, `status`, discounted (`original_price > price`), full-text on `name`/`animal_code`/`breed.name`. Sort: `price`, `created_at`. |
| `animals` (detail) | Single row by id/`animal_code`; RLS limits columns for anon users (no `created_by`, internal notes). |
| `breeds`, `animal_categories` | Public read; write = staff only. |
| `carts`, `cart_items` | Owner or guest session token only. |
| `wishlists`, `wishlist_items` | Owner only. |
| `orders`, `order_items` | Owner read; staff read per role; no client writes. |
| `addresses` | Owner CRUD. |
| `reviews` | Public read of `approved`; owner write `pending`. |
| `notifications` | Owner read/update `read_at`. |
| `medical_records`, `medical_documents` | Customer sees `customer_visible` verified docs for animals they purchased (or public summaries); vets/staff see per role. |

## B. Edge Functions (`/functions/v1/*`)

| Function | Auth | Purpose |
| --- | --- | --- |
| `create-order` | user | Validate cart, prices, discounts, compliance; create order + reservations atomically. Returns order id + payment init payload. |
| `bachs-initiate` | user | Create Bachs hosted checkout for an order (full or commitment fee). Idempotent by `order_id` + amount. |
| `bachs-webhook` | signature | Verify webhook signature → upsert `webhook_events` → update payment/order/transaction → enqueue email. |
| `pod-confirm` | staff (`delivery_manager`+) | Record balance collection on delivery. |
| `medical-sign-url` | authorised | Issue short-lived signed URL for a private medical document. |
| `verify-medical` | `veterinarian`, `super_admin` | Transition document/record status + audit log. |
| `reservation-sweep` | cron (service key) | Release expired reservations, restore `available`. |
| `send-email` | internal | Render branded template → Resend; records `notifications`. |
| `admin-*` mutations | role-gated | Inventory/breed/discount/user-role writes go through functions for audit logging. |

## C. Conventions

- Errors: `{ error: { code, message } }` with HTTP 4xx/5xx; never leak internals.
- All amounts in smallest-major units (numeric 12,2) + ISO currency.
- Idempotency: `payments.reference` unique; `webhook_events.event_id` unique;
  client sends `Idempotency-Key` on `create-order`.
- Rate limiting: edge-level on `bachs-initiate`, `create-order`, auth-adjacent
  endpoints.
- Versioning: function names stable; breaking changes → `/v2/` path.
