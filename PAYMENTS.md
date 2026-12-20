# PawMart — Payments

## Methods

### 1. Bachs (docs.bachs.io)

- Hosted checkout preferred; supports card + bank transfer per merchant config.
- Flow: `create-order` → `bachs-initiate` (Edge Function, service key) →
  redirect customer to hosted page → Bachs calls `bachs-webhook`.
- **Verification is webhook-only.** Browser redirect never marks an order paid.
- Webhook handler: verify signature (per Bachs docs), dedupe via
  `webhook_events(event_id)`, update `payments`/`orders`, insert `transactions`
  ledger rows, send Resend confirmation.
- Idempotency: unique `payments.reference`; retry-safe initiation.
- Sandbox credentials in dev; live keys in prod env only.
- Refunds via Bachs API where supported → `refunded`/`partially_refunded` +
  `transactions(type=refund)`; reconciliation report in admin.

### 2. Payment on Delivery (POD)

- Customer pays a **commitment fee online** (via Bachs), balance on delivery.
- `pod_commitment_pct` configurable in admin business settings (e.g. 20%).
- Stored per order: `total`, `pod_commitment_pct`, `pod_commitment_amount`,
  `amount_paid_online`, `pod_balance`, delivery collection status.
- `pod-confirm` function records balance collection by `delivery_manager`.

## Rules

- No payment secrets in the browser (only publishable identifiers).
- Duplicate-sale protection: hard reservation at order creation; animal
  transitions `reserved → sold` only after verified payment.
- Failed payment → reservation expiry timer → auto-release.
- All pricing/discount math recomputed server-side in `create-order`.

## Phase 5 implementation status

Bachs hosted checkout is implemented in the Cloudflare Worker (`api/`):
- `POST /initializePayment` → `POST https://(sandbox-)api.bachs.io/v1/checkout-sessions`
  with inline `pricing` (USD), `reference` = transaction id, per-order idempotency.
- `POST /webhooks/bachs` — verifies `X-Bachs-Signature-V2` (HMAC-SHA256 of
  `t.body`, 300 s tolerance, any `v1=` accepted), dedupes via `webhookEvents`,
  fulfils `collection.succeeded` / `checkout.completed`, records
  `collection.failed` and `refund.paid`.
- `POST /verifyPayment` — server-side check on the success redirect
  (`GET /v1/checkout-sessions/{id}`); the redirect alone never marks paid.
- `POST /refundPayment` → `POST /v1/refunds` (financeManager/superAdmin).
- `transactions/{id}` collection: pending → processing → successful/failed/
  refunded/partially_refunded; integer cents; customerId; checkoutId; chargeId.
- POD commitment is collected via the same Bachs checkout; balance on delivery.
- Frontend: `services/payments.ts`, `/payment/return` page, retry from Orders.
- Requires `BACHS_API_KEY`, `BACHS_WEBHOOK_SECRET`, `BACHS_BASE_URL` secrets.
  Live payment is unproven until a real sandbox transaction is verified.
