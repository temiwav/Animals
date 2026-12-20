# PawMart — Authentication

Provider: **Supabase Auth**.

## Methods

| Method | Notes |
| --- | --- |
| Email + password | Email verification required before checkout. |
| Google OAuth | Supabase provider config. |
| Facebook OAuth | Supabase provider config. |
| Apple OAuth | Supabase provider; universal sign-in where supported. |
| Phone + OTP | Supabase phone provider (e.g. Twilio) — credentials pending. |

## Flows

- Sign up → `profiles` row created by `handle_new_user` trigger; welcome email.
- Email verification, resend verification, forgot/reset password via Supabase
  emails **replaced by Resend-branded templates** (custom SMTP / auth hooks).
- OAuth callback at `/auth/callback`; PKCE flow via supabase-js.
- Logout: `supabase.auth.signOut()` + query-cache clear.
- Guest cart: anonymous `session_token`; merged into user cart on login
  (`merge_cart` RPC; conflict → keep newest reservation that is still valid).
- Sessions: supabase-js auto-refresh; `onAuthStateChange` drives UI state.
- Password management in `/account/security` (change with re-auth).

## RBAC

- `user_roles` assigns staff roles; JWT carries `app_metadata.roles` synced by
  a trigger so RLS and Edge Functions can check without extra reads.
- Helper `has_role('veterinarian')` used in policies.
- Admin routes double-gated: client route guard + server-side checks (never
  rely on UI alone).

## Security notes

- Redirect URLs whitelisted in Supabase config.
- `service_role` key only in Edge Functions.
- Failed-login rate limiting handled by Supabase; add CAPTCHA on signup if
  abuse appears.
