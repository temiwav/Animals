import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  User, MapPin, Heart, Package, CreditCard, Truck, FileCheck2, ShieldCheck,
  LogOut, Loader2, CheckCircle2, Trash2, X,
} from 'lucide-react'
import { Badge as Pill, Button, Field, Input } from '@/components/ui'
import { useShop } from '@/store/shop'
import { useAuth } from '@/contexts/AuthContext'
import { formatPrice } from '@/lib/format'
import { animals } from '@/data/animals'
import { AnimalImage } from '@/components/AnimalCard'
import { logout, sendResetEmail, friendlyAuthError } from '@/services/auth'
import { updateUserProfile, listAddresses, addAddress, deleteAddress, type Address } from '@/services/users'
import { listMyOrders } from '@/services/orderHistory'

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
  const { user, profile } = useAuth()

  return (
    <div className="container-paw py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">My account</h1>
          <p className="mt-1 text-sm text-ink/55">
            {profile?.displayName || user?.email}
            {profile && <Pill tone={profile.accountStatus === 'active' ? 'green' : 'red'} className="ml-2">{profile.accountStatus}</Pill>}
          </p>
        </div>
        <SignOutButton />
      </div>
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
          {tab === 'profile' && <ProfileTab />}
          {tab === 'addresses' && <AddressesTab />}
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
          {tab === 'orders' && <OrdersTab />}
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
              <p className="mt-4 text-sm text-ink/55">
                Verified medical documents unlock here for animals you have purchased. Access is mediated by a
                Cloud Function — documents are never public.
              </p>
              <ul className="mt-4 space-y-3">
                {animals.filter(a => a.vetVerified).slice(0, 3).map((a) => (
                  <li key={a.id} className="flex items-center justify-between rounded-xl border border-ink/10 p-3 text-sm">
                    <span>{a.name} — {a.id}</span>
                    <Pill tone="outline">Unlocks after purchase</Pill>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {tab === 'security' && <SecurityTab />}
        </section>
      </div>
    </div>
  )
}

function SignOutButton() {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  return (
    <Button variant="outline" disabled={busy} onClick={async () => {
      setBusy(true)
      try { await logout(); navigate('/', { replace: true }) } finally { setBusy(false) }
    }}>
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />} Sign out
    </Button>
  )
}

function ProfileTab() {
  const { user, profile, refreshProfile } = useAuth()
  const [firstName, setFirstName] = useState(profile?.firstName ?? '')
  const [lastName, setLastName] = useState(profile?.lastName ?? '')
  const [phone, setPhone] = useState(profile?.phone ?? '')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    setBusy(true); setMsg(null)
    try {
      await updateUserProfile(user.id, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        displayName: `${firstName} ${lastName}`.trim(),
        phone: phone.trim(),
      })
      await refreshProfile()
      setMsg({ ok: true, text: 'Profile saved.' })
    } catch {
      setMsg({ ok: false, text: 'Could not save your profile. Please try again.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="flex items-center gap-4">
        {(user?.user_metadata?.avatar_url ?? user?.user_metadata?.picture) ? (
          <img src={(user?.user_metadata?.avatar_url ?? user?.user_metadata?.picture) as string} alt="" className="h-14 w-14 rounded-full border border-ink/10 object-cover" />
        ) : (
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-green/10 font-display text-xl font-bold text-green">
            {(profile?.firstName?.[0] ?? user?.email?.[0] ?? 'P').toUpperCase()}
          </span>
        )}
        <div>
          <h2 className="font-display text-xl font-semibold">Profile</h2>
          <p className="text-sm text-ink/55">{user?.email}
            {user?.email_confirmed_at
              ? <Pill tone="green" className="ml-2"><CheckCircle2 className="h-3 w-3" /> verified</Pill>
              : <Pill tone="orange" className="ml-2">unverified</Pill>}
          </p>
        </div>
      </div>
      <form onSubmit={save} className="mt-5 grid max-w-lg gap-4 sm:grid-cols-2">
        <Field label="First name"><Input value={firstName} onChange={(e) => setFirstName(e.target.value)} /></Field>
        <Field label="Last name"><Input value={lastName} onChange={(e) => setLastName(e.target.value)} /></Field>
        <div className="sm:col-span-2"><Field label="Phone"><Input placeholder="+1 555 000 0000" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field></div>
        {msg && <p className={`sm:col-span-2 text-sm ${msg.ok ? 'text-green' : 'text-red-600'}`}>{msg.text}</p>}
        <Button className="w-fit" disabled={busy} type="submit">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save changes
        </Button>
      </form>
    </div>
  )
}

function AddressesTab() {
  const { user } = useAuth()
  const [adding, setAdding] = useState(false)
  const { data, refetch, isLoading } = useQuery({
    queryKey: ['addresses', user?.id],
    queryFn: () => listAddresses(user!.id),
    enabled: Boolean(user),
  })

  return (
    <div>
      <h2 className="font-display text-xl font-semibold">Saved addresses</h2>
      {isLoading && <Loader2 className="mt-4 h-5 w-5 animate-spin text-green" />}
      {!isLoading && (data?.length ?? 0) === 0 && !adding && (
        <div className="mt-5 rounded-2xl border border-dashed border-ink/20 p-8 text-center text-sm text-ink/55">
          No saved addresses yet.
        </div>
      )}
      <ul className="mt-4 space-y-3">
        {data?.map((a) => (
          <li key={a.id} className="flex items-start justify-between gap-3 rounded-xl border border-ink/10 p-4 text-sm">
            <div>
              <p className="font-semibold">{a.label}{a.isDefault && <Pill tone="outline" className="ml-2">default</Pill>}</p>
              <p className="text-ink/60">{a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city} {a.postalCode}, {a.country}</p>
            </div>
            <button onClick={async () => { await deleteAddress(user!.id, a.id!); refetch() }}
              className="rounded-lg p-1.5 text-ink/40 hover:bg-red-50 hover:text-red-600" aria-label="Delete address">
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
      {adding ? (
        <AddressForm uid={user!.id} onDone={() => { setAdding(false); refetch() }} />
      ) : (
        <Button variant="outline" className="mt-4" onClick={() => setAdding(true)}><MapPin className="h-4 w-4" /> Add address</Button>
      )}
    </div>
  )
}

function AddressForm({ uid, onDone }: { uid: string; onDone: () => void }) {
  const [a, setA] = useState<Omit<Address, 'id'>>({ label: 'Home', line1: '', city: '', postalCode: '', country: '' })
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof a, v: string) => setA((s) => ({ ...s, [k]: v }))
  return (
    <form className="mt-5 grid max-w-lg gap-3 sm:grid-cols-2" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true)
      try { await addAddress(uid, a); onDone() } finally { setBusy(false) }
    }}>
      <Field label="Label"><Input value={a.label} onChange={(e) => set('label', e.target.value)} required /></Field>
      <Field label="Country"><Input value={a.country} onChange={(e) => set('country', e.target.value)} required /></Field>
      <div className="sm:col-span-2"><Field label="Address line 1"><Input value={a.line1} onChange={(e) => set('line1', e.target.value)} required /></Field></div>
      <Field label="City"><Input value={a.city} onChange={(e) => set('city', e.target.value)} required /></Field>
      <Field label="Postal code"><Input value={a.postalCode} onChange={(e) => set('postalCode', e.target.value)} required /></Field>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Save</Button>
        <Button type="button" variant="ghost" onClick={onDone}><X className="h-4 w-4" /> Cancel</Button>
      </div>
    </form>
  )
}

function OrdersTab() {
  const { user } = useAuth()
  const { data, isLoading } = useQuery({
    queryKey: ['my-orders', user?.id],
    queryFn: () => listMyOrders(user!.id),
    enabled: Boolean(user),
  })
  return (
    <div>
      <h2 className="font-display text-xl font-semibold">Orders</h2>
      {isLoading && <Loader2 className="mt-4 h-5 w-5 animate-spin text-green" />}
      {data?.length === 0 && (
        <p className="mt-4 text-sm text-ink/55">No orders yet — checkout goes live in Phase 4. <Link to="/shop" className="text-green underline">Browse animals</Link>.</p>
      )}
      <ul className="mt-4 space-y-3">
        {data?.map((o) => (
          <li key={o.id} className="flex items-center justify-between rounded-xl border border-ink/10 p-4 text-sm">
            <span className="font-semibold">{o.orderCode ?? o.id}</span>
            <Pill tone="outline">{o.status ?? 'processing'}</Pill>
          </li>
        ))}
      </ul>
    </div>
  )
}

function SecurityTab() {
  const { user } = useAuth()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const isGoogle = user?.identities?.some((i) => i.provider === 'google')
  return (
    <div>
      <h2 className="font-display text-xl font-semibold">Security</h2>
      <div className="mt-5 max-w-sm space-y-4 text-sm">
        <p className="rounded-2xl bg-beige p-4 text-ink/60">
          Sign-in method{isGoogle ? 's' : ''}: {isGoogle ? 'Google' : 'Email & password'}.
          Password changes are handled by a secure Firebase reset email.
        </p>
        {msg && <p className={`text-sm ${msg.ok ? 'text-green' : 'text-red-600'}`}>{msg.text}</p>}
        <Button variant="outline" disabled={busy || isGoogle} onClick={async () => {
          if (!user?.email) return
          setBusy(true); setMsg(null)
          try {
            await sendResetEmail(user.email)
            setMsg({ ok: true, text: 'Password reset email sent.' })
          } catch (err) {
            setMsg({ ok: false, text: friendlyAuthError(err) })
          } finally { setBusy(false) }
        }}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Email me a password reset link
        </Button>
      </div>
    </div>
  )
}
