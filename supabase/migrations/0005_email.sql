-- 0005: transactional email outbox. Written by the Worker (service role);
-- clients get no policies — email metadata stays server-side.

create table if not exists public.email_log (
  id text primary key,
  "dedupeKey" text unique,              -- e.g. order-confirmation:<orderId>
  kind text not null,                   -- order-confirmation | payment-success | …
  "to" text not null,
  subject text not null,
  status text not null default 'pending',  -- pending | sent | failed | skipped
  "providerId" text,                    -- Resend message id
  error text,
  "orderId" text,
  "sentAt" timestamptz,
  "createdAt" timestamptz not null default now()
);
create index if not exists email_log_kind on public.email_log(kind);
create index if not exists email_log_order on public.email_log("orderId");
create index if not exists email_log_created on public.email_log("createdAt" desc);

alter table public.email_log enable row level security;
-- Staff can inspect delivery status (no secrets or bodies stored).
create policy email_staff_read on public.email_log for select using (public.is_staff());
grant select on public.email_log to authenticated;
