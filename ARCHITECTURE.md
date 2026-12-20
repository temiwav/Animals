# PawMart — Technical Architecture

## 1. Overview

PawMart is a marketplace for individually inventoried live animals (initially dogs
and cats). Unlike commodity ecommerce, every sellable unit is a unique record with
medical documentation, reservation state and legal transport constraints.

```
┌────────────┐   HTTPS    ┌──────────────────┐   service role   ┌─────────────┐
│ React SPA  │ ─────────▶ │  Supabase        │ ◀─────────────── │ Edge Fns    │
│ (Vercel)   │  PostgREST │  Postgres + Auth │                  │ (Deno)      │
└────────────┘            │  + Storage + RLS │                  └──────┬──────┘
      │                   └──────────────────┘                       │
      │                                                            │
      │            ┌─────────────────┐   ┌────────────┐   ┌────────▼───────┐
      └───────────▶│ Google Maps API │   │ Bachs Pay  │   │ Resend email   │
                   └─────────────────┘   └─────┬──────┘   └────────────────┘
                                               │ webhooks (sig verified)
                                               ▼
                                        Edge Function handler
```

## 2. Frontend architecture

- **React 18 + TypeScript + Vite** SPA deployed to Vercel.
- **Tailwind CSS** with a PawMart theme token layer (colours, radius, typography).
- **shadcn/ui** primitives (button, dialog, sheet, form, table, toast…) built on
  Radix; **Lucide** for icons.
- **TanStack Query** for server state (catalogue, cart, orders); React Hook Form +
  Zod for forms; React Router v6 for routing.
- Supabase JS v2 client with typed generated Database types
  (`supabase gen types typescript`).
- Route groups:
  - `/` storefront (Frisk-style single-page shopping experience)
  - `/shop`, `/dogs`, `/cats`, `/breeds`, `/breeds/:slug`, `/animals/:id`
  - `/offers`, `/about`
  - `/cart`, `/checkout`, `/order/:id/confirmation`
  - `/auth/*` (login, register, forgot, reset, verify, callback)
  - `/account/*` (profile, addresses, wishlist, orders, transactions, documents,
    notifications, support)
  - `/admin/*` (role-gated dashboard)

## 3. Backend architecture

- **Supabase Postgres** is the system of record. All reads go through PostgREST
  with Row-Level Security; all writes with business rules go through Edge
  Functions or RPC functions that run as the caller (RLS still applies).
- **Supabase Edge Functions (Deno)** for privileged operations:
  - `create-order` — validate prices/discounts server-side, reserve animals,
    create order + order_items atomically.
  - `bachs-initiate` — create Bachs payment session, return hosted checkout URL.
  - `bachs-webhook` — verify signature, update payment/order, trigger emails.
  - `commit-fee-initiate` / `pod-webhook` — Payment-on-Delivery commitment fee.
  - `send-email` — internal helper invoked via `pg_net`/DB webhooks or by other
    functions; calls Resend.
  - `reservation-sweep` — scheduled (Supabase cron) to expire stale cart/order
    reservations and restore availability.
  - `verify-medical` — veterinarian/admin verification transitions.
- **Supabase Storage**: `animal-media` (public, optimised images/videos) and
  `medical-docs` (private, signed URLs only).
- **Secrets** live in Supabase Edge Function env + Vercel env; never in client code.

## 4. Key domain flows

### Purchase
1. Customer adds animal to cart → `cart_items` + soft reservation (TTL e.g. 30 min).
2. Checkout → `create-order` revalidates availability, prices, discounts,
   destination compliance; creates order (`pending_payment`) and extends a hard
   reservation.
3. Bachs: `bachs-initiate` returns hosted checkout; webhook confirms → order
   `paid`, reservation → sold, confirmation email via Resend.
4. Payment on Delivery: online commitment fee via Bachs; balance marked
   `due_on_delivery`; delivery confirmation reconciles.
5. Webhook handlers are idempotent (unique `payment_reference`, processed-event
   table).

### Medical verification
`medical_documents.status`: `pending → verified | rejected`. Only `veterinarian`
and `super_admin`/`store_manager` roles can transition, enforced by RLS + a
`verify-medical` function that writes an audit log row. Customers see only
documents flagged `customer_visible` via short-lived signed URLs.

## 5. Integrations

- **Bachs** (docs.bachs.io): hosted checkout where supported; server-verified
  webhooks; idempotency keys; reconciliation report in admin.
- **Google Maps**: Places Autocomplete + Geocoding in checkout address form;
  restricted browser API key (HTTP referrers); lat/lng stored on `addresses`.
- **Resend**: transactional email from Edge Functions using branded React/HTML
  templates (see `PAYMENTS.md`, `docs/CREDENTIALS.md`).
- **Supabase Auth**: email/password, Google, Facebook, Apple, phone OTP.

## 6. Testing strategy

- Vitest + RTL unit/component tests (pricing, discount engine, forms).
- Edge Function unit tests with `deno test` where practical.
- Playwright e2e: browse → animal detail → cart → checkout (Bachs sandbox) →
  webhook simulation; auth flows; admin CRUD.
- DB tests via `pgTAP` optional; RLS policies covered by integration tests
  asserting denied access.

## 7. Environments

| Env | Frontend        | Supabase project | Bachs    |
| --- | --------------- | ---------------- | -------- |
| dev | localhost:5173  | dev project      | sandbox  |
| prod| pawmart domain  | prod project     | live     |
