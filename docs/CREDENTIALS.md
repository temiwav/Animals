# Required Credentials & Access

Owner must provide before the relevant phase. Never committed to the repo.

| Credential | Needed for | Where stored | Phase |
| --- | --- | --- | --- |
| Supabase project URL + anon key | Frontend client | `.env.local` / Vercel env | 2 |
| Supabase `service_role` key | Edge Functions only | `supabase secrets` | 2 |
| Supabase DB access (CLI token) | Migrations | local + CI secret | 2 |
| Google Maps browser API key (restricted: Maps JS, Places, Geocoding) | Checkout autocomplete | Vercel env | 4 |
| Google OAuth client ID/secret | Auth provider | Supabase dashboard | 3 |
| Facebook OAuth app ID/secret | Auth provider | Supabase dashboard | 3 |
| Apple OAuth (Services ID, Team ID, Key ID, private key) | Auth provider | Supabase dashboard | 3 |
| Phone OTP provider (e.g. Twilio SID/token/from number) | Phone auth | Supabase dashboard | 3 |
| Resend API key + verified domain (SPF/DKIM) | Transactional email | `supabase secrets` | 3 |
| Bachs merchant sandbox keys + webhook secret | Payments dev | `supabase secrets` | 5 |
| Bachs live keys | Launch | `supabase secrets` | 7 |
| Production domain DNS access | Deploy | — | 7 |
| Decision: phone OTP provider choice | Auth | — | 3 |
| Decision: carrier/partner for live-animal transport | Deliveries | — | 4 |
