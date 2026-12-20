# PawMart — Deployment

## Targets

- **Frontend**: Vercel (Vite SPA). `vercel.json` rewrites → SPA fallback, security
  headers, asset caching.
- **Backend**: Supabase project — migrations via `supabase db push` /
  `supabase migration up` in CI; Edge Functions via `supabase functions deploy`.
- **Cron**: `reservation-sweep` scheduled in Supabase (pg_cron/net) e.g. every 15 min.

## Environments

- `.env.local` (gitignored) for dev; Vercel env vars + `supabase secrets set` for
  functions. Template: `.env.example`.
- Required vars listed in `docs/CREDENTIALS.md`.

## Pipeline (planned, Phase 7)

1. PR → lint + typecheck + Vitest (+ deno test for functions).
2. Migrations applied to staging Supabase project; Playwright e2e against preview.
3. Merge → Vercel production deploy + `supabase db push` (migration-gated).
4. Post-deploy smoke: homepage, animal detail, checkout initiation (sandbox).

## Rollback

- Vercel instant rollback; DB migrations are forward-only — write reversible
  migrations (paired down notes in each migration header).

## Domain & email

- Custom domain on Vercel; Resend domain verification (SPF/DKIM) before
  production emails.
