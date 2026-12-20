# PawMart — Security Architecture

## Principles

- **RLS everywhere**: every table has policies; deny-by-default. anon/authenticated
  read only public catalogue slices; all commerce writes via Edge Functions.
- **Server-side authorisation**: role checks in functions + RLS `has_role()`.
- **No secrets client-side**: `service_role`, Bachs secret/webhook secret,
  Resend key, Google server key — Supabase/Vercel env only. Browser gets anon
  key + restricted Google Maps key (HTTP referrer + API restrictions).
- **Signed URLs** for private medical docs; short TTL.
- **Webhook verification**: Bachs signature check; dedupe via `webhook_events`.
- **Idempotency** on order creation and payment initiation.
- **Audit logging**: `audit_logs` on all privileged mutations (role grants,
  medical verification, price edits, refunds, manual order status changes).
- **Input validation**: Zod schemas shared between client forms and functions.
- **Rate limiting**: edge middleware on payment/order/auth endpoints; Supabase
  built-in auth limits.
- **Upload safety**: allowlist MIME/ext, size caps, randomised storage paths.
- **PII minimisation**: addresses snapshot onto order; access owner-scoped.
- **Transport**: HTTPS only; HSTS via Vercel; CSP/helmet-equivalent headers in
  `vercel.json`.

## Threat notes

- Guest-cart hijack mitigated by unguessable `session_token` (uuid) not cookies alone.
- Animal double-sale prevented by unique active-reservation index + transaction.
- Webhook replay prevented by `event_id` uniqueness + timestamp tolerance.
- Privilege escalation prevented by `user_roles` writes requiring `super_admin`
  via function (no direct table write).

## Secrets inventory

See `docs/CREDENTIALS.md` for required keys and who provides them.
