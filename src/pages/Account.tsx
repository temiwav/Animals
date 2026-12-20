import { useState } from 'react'
import { Link } from 'react-router-dom'
import { User, MapPin, Heart, Package, CreditCard, Truck, FileCheck2, ShieldCheck } from 'lucide-react'
import { Badge as Pill, Button } from '@/components/ui'
import { useShop } from '@/store/shop'
import { formatPrice } from '@/lib/format'
import { animals } from '@/data/animals'
import { AnimalImage } from '@/components/AnimalCard'

const TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'addresses', label: 'Addresses', icon: MapPin },
  { id: 'wishlist', label: 'Wishlist', icon: Heart },
  { id: 'orders', label: 'Orders', icon: Package },
  { id: 'transactions', label: 'Transactions', icon: CreditCard },
  { id: 'tracking', label: 'Delivery tracking', icon: Truck },
  { id: 'medical', label: 'Medical reports', icon: FileCheck2 },
  { id: 'security', label: 'Security', icon: ShieldCheck },
] as const

export default function Account() {
  const [tab, setTab] = useState<string>('profile')
  const { wishlist } = useShop()

  return (
    <div className="container-paw py-10">
      <h1 className="font-display text-3xl font-semibold">My account</h1>
      <p className="mt-1 text-sm text-ink/55">Demonstration dashboard — live data arrives with Firebase Auth in Phase 3.</p>
      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="h-fit rounded-2xl border border-ink/10 bg-white p-3 lg:sticky lg:top-32">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id)}
              className={`flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition ${tab === id ? 'bg-green text-white' : 'text-ink/70 hover:bg-beige'}`}>
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </aside>
        <section className="rounded-2xl border border-ink/10 bg-white p-6 sm:p-8">
          {tab === 'profile' && (
            <div>
              <h2 className="font-display text-xl font-semibold">Profile</h2>
              <div className="mt-5 grid max-w-lg gap-4 sm:grid-cols-2">
                <div><p className="label">Full name</p><input className="input-field" defaultValue="Demo Customer" /></div>
                <div><p className="label">Phone</p><input className="input-field" placeholder="+1 555 000 0000" /></div>
                <div className="sm:col-span-2"><p className="label">Email</p><input className="input-field" defaultValue="demo@pawmart.example" disabled /></div>
              </div>
              <Button className="mt-5">Save changes</Button>
            </div>
          )}
          {tab === 'addresses' && (
            <div>
              <h2 className="font-display text-xl font-semibold">Saved addresses</h2>
              <div className="mt-5 rounded-2xl border border-dashed border-ink/20 p-8 text-center text-sm text-ink/55">
                No saved addresses yet — addresses are stored securely after Phase 3 sign-in.
              </div>
              <Button variant="outline" className="mt-4"><MapPin className="h-4 w-4" /> Add address</Button>
            </div>
          )}
          {tab === 'wishlist' && (
            <div>
              <h2 className="font-display text-xl font-semibold">Wishlist</h2>
              {wishlist.length === 0 ? (
                <p className="mt-4 text-sm text-ink/55">Empty — <Link to="/shop" className="text-green underline">find a companion</Link>.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {wishlist.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 rounded-xl border border-ink/10 p-3">
                      <div className="h-12 w-14 overflow-hidden rounded-lg bg-beige"><AnimalImage src={a.images[0]} alt={a.name} /></div>
                      <Link to={`/animal/${a.id}`} className="flex-1 text-sm font-medium hover:text-green">{a.name} · {a.breedName}</Link>
                      <span className="text-sm font-bold text-green">{formatPrice(a.price)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {tab === 'orders' && (
            <div>
              <h2 className="font-display text-xl font-semibold">Orders</h2>
              <DemoOrder />
            </div>
          )}
          {tab === 'transactions' && (
            <div>
              <h2 className="font-display text-xl font-semibold">Transaction history</h2>
              <p className="mt-4 rounded-2xl bg-beige p-4 text-sm text-ink/60">Payment ledger appears here once Bachs integration ships in Phase 5.</p>
            </div>
          )}
          {tab === 'tracking' && (
            <div>
              <h2 className="font-display text-xl font-semibold">Delivery tracking</h2>
              <p className="mt-4 rounded-2xl bg-beige p-4 text-sm text-ink/60">Live tracking activates once deliveries are enabled in Phase 4.</p>
            </div>
          )}
          {tab === 'medical' && (
            <div>
              <h2 className="font-display text-xl font-semibold">Medical reports</h2>
              <ul className="mt-4 space-y-3">
                {animals.filter(a => a.vetVerified).slice(0, 3).map((a) => (
                  <li key={a.id} className="flex items-center justify-between rounded-xl border border-ink/10 p-3 text-sm">
                    <span>{a.name} — {a.id}</span>
                    <Pill tone="outline">Available after adoption (demo)</Pill>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {tab === 'security' && (
            <div>
              <h2 className="font-display text-xl font-semibold">Security</h2>
              <div className="mt-5 max-w-sm space-y-4">
                <div><p className="label">Current password</p><input type="password" className="input-field" /></div>
                <div><p className="label">New password</p><input type="password" className="input-field" /></div>
                <Button variant="outline">Update password</Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function DemoOrder() {
  const a = animals[0]
  return (
    <div className="mt-4 rounded-2xl border border-ink/10 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">Demo order PM-ORD-001</p>
        <Pill tone="outline">Demo — awaiting backend</Pill>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="h-12 w-14 overflow-hidden rounded-lg bg-beige"><AnimalImage src={a.images[0]} alt={a.name} /></div>
        <p className="text-sm">{a.name} · {a.breedName}</p>
      </div>
    </div>
  )
}
