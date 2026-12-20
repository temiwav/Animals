# PawMart — Design Specification

## Source references

- **Primary layout reference**: Frisk ecommerce homepage (supplied image 1).
  We reproduce its structure, spacing, hierarchy and shopping interactions.
- **Brand reference only**: PawMart concept image (supplied image 2). We take
  logo, wordmark and colour identity only — NOT its layout.

Final outcome: the Frisk interface redesigned as PawMart, selling **animals**
(not pet accessories).

## Brand tokens

| Token | Value |
| --- | --- |
| `green` (primary) | `#064B35` |
| `green-deep` | `#073D2D` |
| `orange` (accent/CTA-highlight) | `#F58220` |
| `cream` (page bg) | `#FFF9F0` |
| `beige` (alt section bg) | `#F5EFE5` |
| `white` | `#FFFFFF` |
| `ink` (text) | `#17251F` |

- Logo: orange paw-print glyph + "PawMart" wordmark (replaces Frisk logo/wordmark).
- Typography: premium serif-ish display for hero headings, clean sans for UI
  (final pairing chosen in Phase 1; e.g. Fraunces/Inter class pairing).
- Photography: professional dog/cat imagery; consistently sized, optimised
  (AVIF/WebP, srcset). Licensed or generated assets only — original implementation.

## Frisk interface analysis (what we reproduce)

1. **Announcement bar** (top, dark): shipping/promo message + "See details"
   link; right side locale/currency + social icons.
2. **Header**: left logo; centre search input (rounded, full-width); right
   Login/Account + Cart with count and subtotal. Second row: nav links
   (`Shop all, Explore, Collections, Blog, About, FAQ`) left; `Shipping,
   Returns, Join the pack` right.
3. **Promo strip** (coloured band): "Paw Points" style rewards announcement.
4. **Hero grid**: large left hero banner (photo background, headline +
   subcopy + two CTAs) ~2/3 width; right column two stacked promo cards
   (top: dark/green dog card, bottom: beige cat card), each with small
   heading, subtext, pill CTA.
5. **Trust row**: 4 items with icons (Paw Points / Free shipping / Easy
   Returns / Vet-approved), icon + bold label + small caption.
6. **Shop by category**: section heading + grid of rounded image cards,
   category label overlaid bottom-left with arrow on hover; two rows (4+4
   in reference; we use Dogs/Cats + breed discovery tiles).
7. **Bestsellers**: heading + category filter pills (right aligned) +
   horizontal product cards with image, badges (`BESTSELLER`, `SAVE $3`,
   `VET APPROVED`, `NEW`, `STAFF PICK`), name, rating, price/old price.
8. General: generous whitespace, large rounded corners on cards, cream
   background, olive/green CTA pills, confident typography scale.

## PawMart adaptation

- Nav: Home, Shop, Dogs, Cats, Breeds, Offers, About Us; icons Search,
  Account, Wishlist, Cart.
- Hero: professional dog+cat photography; headline e.g. "Happy pets,
  happy life" → PawMart-voiced equivalent; CTAs "Shop all" / "Shop by breed".
- Right promos: "New arrivals for dogs" (deep green card) + "Perfect
  companions for cats" (beige card).
- Category grid: **Dogs** and **Cats** primary tiles, then breed-discovery
  tiles (popular breeds). No food/toy/grooming categories.
- Product cards = animal cards: photo, name, breed, gender/age, price,
  `SALE`/`NEW`/`VET VERIFIED` badges, wishlist heart, quick add.
- Sections order (homepage): announcement bar → header → promo strip →
  hero grid → trust row → shop by category/breed → featured animals →
  bestsellers → discounted animals → browse by breed → vet documentation
  trust section → reviews → newsletter → footer.
- Same spacing rhythm, card radii (~16–20px), and responsive collapse
  (hero stacks, promo cards full width, category grid 2-col mobile).

## Asset plan

- Hero: golden retriever / dog+cat living-room shot (wide, ~1200×800).
- Dog promo: dark-card dog portrait; cat promo: cat in bed (warm beige).
- Category/breed tiles: square-ish 4:3 imagery per breed.
- Animal cards: 4:3 portrait consistent crop.
- All imagery properly licensed or generated; stored in Supabase
  `animal-media` public bucket with derived sizes.
