# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased] — Phase 0

### Added
- Repository audit and Phase 0 documentation baseline:
  README, ARCHITECTURE, DATABASE, API, AUTHENTICATION, PAYMENTS,
  MEDICAL_RECORDS, SECURITY, DEPLOYMENT, PROGRESS.
- `docs/DESIGN.md` — Frisk interface analysis + PawMart brand tokens.
- `docs/ROADMAP.md` — eight-phase plan with acceptance criteria.
- `docs/CREDENTIALS.md` — required third-party credentials checklist.
- `.gitignore`, `.env.example`.

### Added — Phase 1
- Vite + React 18 + TypeScript + Tailwind storefront (PawMart tokens, Fraunces/Inter).
- Frisk-structured homepage: announcement bar, header, nav, promo strip,
  hero + dual promos, trust row, categories, featured/bestseller/offer rails,
  breed discovery, vet-trust, demo testimonials, newsletter, footer.
- Routes: /, /shop, /dogs, /cats, /breeds, /breeds/:slug, /offers,
  /animal/:id, /wishlist, /cart, /checkout, /login, /register,
  /forgot-password, /reset-password, /verify-email, /account, /orders,
  /about, /contact.
- Working search, filters, sorting, wishlist, cart, save-for-later
  (localStorage), checkout validation with POD commitment-fee display.
- 20 licensed breed photos (Dog CEO API, TheCatAPI) in `public/images`.
