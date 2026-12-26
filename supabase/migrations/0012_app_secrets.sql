-- Write-only integration secret store for the Cloudflare Worker.
-- The dashboard can store credentials here; ONLY service_role (BYPASSRLS,
-- used exclusively by the Worker) can read them. No authenticated/anon
-- policy exists, so no browser session can ever read or write this table.

create table if not exists public.app_secrets (
  name        text primary key,
  value       text not null,
  "updatedAt" timestamptz not null default now(),
  "updatedBy" uuid
);

alter table public.app_secrets enable row level security;
-- Intentionally no policies: deny-all for anon/authenticated.
-- service_role bypasses RLS; Worker env vars take precedence over stored rows.
