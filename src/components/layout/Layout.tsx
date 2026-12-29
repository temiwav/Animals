import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Search, User, Heart, ShoppingCart, Menu, X, PawPrint, Facebook, Instagram, Twitter, Youtube, MapPin, Mail, Phone } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { useShop } from '@/store/shop'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'
import { DISPLAY_CURRENCIES, type DisplayCurrency } from '@/lib/format'

const NAV = [
  { to: '/shop', label: 'Shop All' },
  { to: '/dogs', label: 'Dogs' },
  { to: '/cats', label: 'Cats' },
  { to: '/breeds', label: 'Breeds' },
  { to: '/offers', label: 'Offers' },
  { to: '/about', label: 'About Us' },
  { to: '/contact', label: 'Contact' },
]

export function Layout() {
  const { cartCount, wishlistIds, displayCurrency, setCurrency } = useShop()
  const { user, profile } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [q, setQ] = useState('')
  const navigate = useNavigate()

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    navigate(q.trim() ? `/shop?q=${encodeURIComponent(q.trim())}` : '/shop')
    setMobileOpen(false)
  }

  return (
    <div className="flex min-h-screen flex-col">
      {/* 1 — Announcement bar */}
      <div className="bg-ink text-[13px] text-cream/90">
        <div className="container-paw flex h-9 items-center justify-between gap-4">
          <p className="flex items-center gap-2 truncate">
            <PawPrint className="h-3.5 w-3.5 shrink-0 text-orange" />
            Free delivery on eligible animal purchases — <Link to="/offers" className="underline underline-offset-2 hover:text-orange">see details</Link>
          </p>
          <div className="hidden items-center gap-3 sm:flex">
            <label className="flex items-center gap-1.5">
              <span className="sr-only">Display currency</span>
              <select
                value={displayCurrency}
                onChange={(e) => setCurrency(e.target.value as DisplayCurrency)}
                className="cursor-pointer bg-transparent text-cream/90"
                title="Display currency — checkout charges in USD"
              >
                {DISPLAY_CURRENCIES.map((c) => <option key={c} value={c} className="text-ink">{c}</option>)}
              </select>
            </label>
            <span className="flex items-center gap-2.5 text-cream/70">
              <Facebook className="h-3.5 w-3.5" /><Instagram className="h-3.5 w-3.5" /><Twitter className="h-3.5 w-3.5" /><Youtube className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </div>

      {/* 2 — Main header */}
      <header className="sticky top-0 z-40 border-b border-ink/10 bg-cream/95 backdrop-blur">
        <div className="container-paw flex h-16 items-center gap-4">
          <button className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className="h-6 w-6" />
          </button>
          <Logo />
          <form onSubmit={submit} className="mx-auto hidden max-w-xl flex-1 md:block">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search animals, breeds, IDs…"
                className="input-field rounded-full py-3 pl-11"
              />
            </div>
          </form>
          <div className="ml-auto flex items-center gap-1 md:gap-2">
            <Link to={user ? '/account' : '/login'} className="hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium hover:bg-ink/5 sm:flex">
              <User className="h-5 w-5" />
              <span className="max-w-24 truncate">{user ? (profile?.firstName || 'Account') : 'Sign in'}</span>
            </Link>
            <Link to="/wishlist" className="relative rounded-full p-2.5 hover:bg-ink/5" aria-label="Wishlist">
              <Heart className="h-5 w-5" />
              {wishlistIds.length > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-orange text-[11px] font-bold text-white">
                  {wishlistIds.length}
                </span>
              )}
            </Link>
            <Link to="/cart" className="relative rounded-full p-2.5 hover:bg-ink/5" aria-label="Cart">
              <ShoppingCart className="h-5 w-5" />
              {cartCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-orange text-[11px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* 3 — Nav row */}
        <nav className="hidden border-t border-ink/5 lg:block">
          <div className="container-paw flex items-center justify-between">
            <ul className="flex items-center gap-1">
              {NAV.map((n) => (
                <li key={n.to}>
                  <NavLink
                    to={n.to}
                    className={({ isActive }) =>
                      cn('block px-4 py-3 text-sm font-medium text-ink/80 hover:text-green', isActive && 'text-green')
                    }
                  >
                    {n.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-4 text-sm text-ink/60">
              <span>Delivery Info</span>
              <Link to="/account" className="font-semibold text-green">My Account</Link>
            </div>
          </div>
        </nav>
      </header>

      {/* 4 — Promo strip */}
      <div className="bg-green text-white">
        <p className="container-paw flex h-10 items-center justify-center gap-2 text-center text-[13px] font-medium">
          <PawPrint className="h-4 w-4 text-orange" />
          PawMart Promise — every animal arrives with individual veterinary documentation
        </p>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setMobileOpen(false)} />
          <div className="absolute left-0 top-0 h-full w-80 max-w-[85%] bg-cream p-6 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <Logo />
              <button onClick={() => setMobileOpen(false)} aria-label="Close menu"><X className="h-6 w-6" /></button>
            </div>
            <form onSubmit={submit} className="relative mb-6">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search animals…" className="input-field rounded-full pl-11" />
            </form>
            <ul className="space-y-1">
              {NAV.map((n) => (
                <li key={n.to}>
                  <NavLink to={n.to} onClick={() => setMobileOpen(false)} className="block rounded-xl px-4 py-3 font-medium hover:bg-beige">
                    {n.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="mt-6 border-t border-ink/10 pt-4">
              <NavLink to={user ? '/account' : '/login'} onClick={() => setMobileOpen(false)} className="block rounded-xl px-4 py-3 font-medium hover:bg-beige">{user ? 'My Account' : 'Sign in'}</NavLink>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      {/* 13 — Footer */}
      <footer className="mt-16 bg-green-deep text-cream/85">
        <div className="container-paw grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo light />
            <p className="mt-4 max-w-xs text-sm text-cream/70">
              PawMart connects loving homes with healthy, vet-documented dogs and cats — every animal individually cared for.
            </p>
            <div className="mt-5 flex gap-3 text-cream/70">
              <Facebook className="h-5 w-5 hover:text-orange" /><Instagram className="h-5 w-5 hover:text-orange" />
              <Twitter className="h-5 w-5 hover:text-orange" /><Youtube className="h-5 w-5 hover:text-orange" />
            </div>
          </div>
          <div>
            <h4 className="mb-4 font-semibold text-white">Shop</h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/dogs" className="hover:text-orange">Shop Dogs</Link></li>
              <li><Link to="/cats" className="hover:text-orange">Shop Cats</Link></li>
              <li><Link to="/breeds" className="hover:text-orange">Browse Breeds</Link></li>
              <li><Link to="/offers" className="hover:text-orange">Offers</Link></li>
              <li><Link to="/shop" className="hover:text-orange">Shop All</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="mb-4 font-semibold text-white">Support</h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/contact" className="hover:text-orange">Contact Us</Link></li>
              <li><Link to="/faq" className="hover:text-orange">Help Centre / FAQ</Link></li>
              <li><Link to="/about" className="hover:text-orange">About PawMart</Link></li>
              <li><Link to="/shipping" className="hover:text-orange">Delivery Information</Link></li>
              <li><Link to="/privacy" className="hover:text-orange">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-orange">Terms &amp; Conditions</Link></li>
              <li><Link to="/account" className="hover:text-orange">My Account</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="mb-4 font-semibold text-white">Get in touch</h4>
            <ul className="space-y-3 text-sm">
              <li className="flex items-center gap-2.5"><MapPin className="h-4 w-4 text-orange" /> PawMart Care Centre</li>
              <li className="flex items-center gap-2.5"><Mail className="h-4 w-4 text-orange" /> hello@pawmart.example</li>
              <li className="flex items-center gap-2.5"><Phone className="h-4 w-4 text-orange" /> +1 (555) 010-0100</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="container-paw flex flex-wrap items-center justify-between gap-3 py-5 text-xs text-cream/60">
            <p>© {new Date().getFullYear()} PawMart. All rights reserved.</p>
            <div className="flex gap-5">
              <Link to="/about" className="hover:text-orange">Privacy Policy</Link>
              <Link to="/about" className="hover:text-orange">Terms &amp; Conditions</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
