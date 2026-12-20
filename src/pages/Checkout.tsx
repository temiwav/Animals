import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Lock, Truck, Zap, Store, CreditCard, HandCoins, Info } from 'lucide-react'
import { Button, Field, Input, Select, Badge } from '@/components/ui'
import { AnimalImage } from '@/components/AnimalCard'
import { formatPrice } from '@/lib/format'
import { useShop } from '@/store/shop'
import { cn } from '@/lib/utils'

const COUNTRIES = [
  'United States', 'United Kingdom', 'Austria', 'Belgium', 'Bulgaria', 'Croatia', 'Cyprus', 'Czechia',
  'Denmark', 'Estonia', 'Finland', 'France', 'Germany', 'Greece', 'Hungary', 'Ireland', 'Italy',
  'Latvia', 'Lithuania', 'Luxembourg', 'Malta', 'Netherlands', 'Poland', 'Portugal', 'Romania',
  'Slovakia', 'Slovenia', 'Spain', 'Sweden',
]

const POD_FEE_PCT = 20 // illustrative commitment fee — configured by admins in later phases

const DELIVERY = [
  { id: 'standard', icon: Truck, label: 'Standard Delivery', sub: '3–7 days', fee: 149 },
  { id: 'express', icon: Zap, label: 'Express Delivery', sub: '1–3 days', fee: 299 },
  { id: 'pickup', icon: Store, label: 'Store Pickup', sub: 'Same day (~6h after ordering)', fee: 0 },
] as const

type Errors = Record<string, string>

export default function Checkout() {
  const { cart, subtotal } = useShop()
  const [delivery, setDelivery] = useState<string>('standard')
  const [payment, setPayment] = useState<'bachs' | 'pod'>('bachs')
  const [form, setForm] = useState({
    name: '', email: '', phone: '', recipient: '', country: '', region: '', street: '',
    city: '', postal: '', landmark: '', instructions: '', notes: '',
  })
  const [errors, setErrors] = useState<Errors>({})
  const [placed, setPlaced] = useState(false)

  const fee = DELIVERY.find((d) => d.id === delivery)!.fee
  const total = subtotal + fee
  const podFee = Math.round((total * POD_FEE_PCT) / 100)
  const podBalance = total - podFee

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const validate = (): Errors => {
    const e: Errors = {}
    if (!form.name.trim()) e.name = 'Full name is required'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Valid email required'
    if (!/^\+?[\d\s()-]{7,}$/.test(form.phone)) e.phone = 'Valid phone required'
    if (delivery !== 'pickup') {
      if (!form.recipient.trim()) e.recipient = 'Recipient name required'
      if (!form.country) e.country = 'Select a country'
      if (!form.street.trim()) e.street = 'Street address required'
      if (!form.city.trim()) e.city = 'City / area required'
      if (!form.postal.trim()) e.postal = 'Postal code required'
    }
    return e
  }

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length === 0) setPlaced(true)
  }

  const missing = useMemo(() => cart.filter((a) => a.status !== 'available'), [cart])

  if (cart.length === 0) {
    return (
      <div className="container-paw py-20 text-center">
        <h1 className="font-display text-2xl">Your cart is empty</h1>
        <Link to="/shop" className="btn-pill mt-4 bg-green text-white">Meet the animals</Link>
      </div>
    )
  }

  if (placed) {
    return (
      <div className="container-paw max-w-2xl py-16 text-center">
        <div className="rounded-3xl border border-ink/10 bg-white p-10">
          <Badge tone="green" className="mx-auto">Demo order received</Badge>
          <h1 className="font-display mt-4 text-3xl font-semibold">Thank you, {form.name.split(' ')[0]}!</h1>
          <p className="mt-3 text-ink/65">
            This confirms the checkout interface only — no real order was created and no payment was taken.
            Order creation, Bachs payments and emails arrive in Phases 4–5.
          </p>
          <div className="mt-6 rounded-2xl bg-beige p-5 text-left text-sm">
            <p className="flex justify-between"><span>Animals</span><b>{cart.length}</b></p>
            <p className="flex justify-between"><span>Delivery</span><b>{DELIVERY.find(d=>d.id===delivery)!.label}</b></p>
            <p className="flex justify-between"><span>Payment</span><b>{payment === 'bachs' ? 'Bachs (demo)' : `Payment on Delivery — ${POD_FEE_PCT}% fee`}</b></p>
            <p className="mt-2 flex justify-between border-t border-ink/10 pt-2 text-base"><span>Total</span><b className="text-green">{formatPrice(total)}</b></p>
          </div>
          <Link to="/shop" className="btn-pill mt-6 bg-green text-white">Back to shop</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="container-paw py-10">
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">Checkout</h1>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-ink/55"><Info className="h-4 w-4" /> Frontend demonstration — payment processing arrives in Phase 5. No card details are collected.</p>

      <form onSubmit={submit} noValidate className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-8">
          {/* Customer */}
          <section className="rounded-3xl border border-ink/10 bg-white p-6 sm:p-8">
            <h2 className="font-display text-xl font-semibold">Your details</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Full name" error={errors.name}><Input value={form.name} onChange={set('name')} placeholder="Jane Doe" /></Field>
              <Field label="Phone number" error={errors.phone}><Input value={form.phone} onChange={set('phone')} placeholder="+1 555 000 0000" /></Field>
              <div className="sm:col-span-2"><Field label="Email" error={errors.email}><Input type="email" value={form.email} onChange={set('email')} placeholder="jane@example.com" /></Field></div>
            </div>
          </section>

          {/* Delivery method */}
          <section className="rounded-3xl border border-ink/10 bg-white p-6 sm:p-8">
            <h2 className="font-display text-xl font-semibold">Delivery</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {DELIVERY.map(({ id, icon: Icon, label, sub, fee: f }) => (
                <button key={id} type="button" onClick={() => setDelivery(id)}
                  className={cn('rounded-2xl border p-4 text-left transition', delivery === id ? 'border-green bg-green/5 ring-2 ring-green/20' : 'border-ink/15 hover:border-green/50')}>
                  <Icon className="h-5 w-5 text-green" />
                  <p className="mt-2 text-sm font-semibold">{label}</p>
                  <p className="text-xs text-ink/55">{sub}</p>
                  <p className="mt-1 text-xs font-bold text-green">{f ? formatPrice(f) : 'Free'}</p>
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-ink/50">Live-animal transport options are destination-dependent; final eligibility is validated server-side in Phase 4.</p>
          </section>

          {/* Address */}
          {delivery !== 'pickup' && (
            <section className="rounded-3xl border border-ink/10 bg-white p-6 sm:p-8">
              <h2 className="font-display text-xl font-semibold">Delivery address</h2>
              <p className="mt-1 text-xs text-ink/50">Google Maps autocomplete arrives in Phase 4 — manual entry for now.</p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <Field label="Recipient name" error={errors.recipient}><Input value={form.recipient} onChange={set('recipient')} /></Field>
                <Field label="Country" error={errors.country}>
                  <Select value={form.country} onChange={set('country')}>
                    <option value="">Select country</option>
                    {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
                  </Select>
                </Field>
                <Field label="State / region"><Input value={form.region} onChange={set('region')} /></Field>
                <Field label="City / area" error={errors.city}><Input value={form.city} onChange={set('city')} /></Field>
                <div className="sm:col-span-2"><Field label="Street address" error={errors.street}><Input value={form.street} onChange={set('street')} /></Field></div>
                <Field label="Postal code" error={errors.postal}><Input value={form.postal} onChange={set('postal')} /></Field>
                <Field label="Landmark (optional)"><Input value={form.landmark} onChange={set('landmark')} /></Field>
                <div className="sm:col-span-2"><Field label="Delivery instructions (optional)"><textarea className="input-field" rows={2} value={form.instructions} onChange={set('instructions')} /></Field></div>
                <div className="sm:col-span-2"><Field label="Order notes (optional)"><textarea className="input-field" rows={2} value={form.notes} onChange={set('notes')} /></Field></div>
              </div>
            </section>
          )}

          {/* Payment */}
          <section className="rounded-3xl border border-ink/10 bg-white p-6 sm:p-8">
            <h2 className="font-display text-xl font-semibold">Payment</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => setPayment('bachs')}
                className={cn('rounded-2xl border p-5 text-left transition', payment === 'bachs' ? 'border-green bg-green/5 ring-2 ring-green/20' : 'border-ink/15 hover:border-green/50')}>
                <CreditCard className="h-5 w-5 text-green" />
                <p className="mt-2 font-semibold">Pay online — Bachs</p>
                <p className="mt-1 text-xs text-ink/55">Secure hosted checkout (card / bank transfer). Sandbox integration in Phase 5.</p>
              </button>
              <button type="button" onClick={() => setPayment('pod')}
                className={cn('rounded-2xl border p-5 text-left transition', payment === 'pod' ? 'border-green bg-green/5 ring-2 ring-green/20' : 'border-ink/15 hover:border-green/50')}>
                <HandCoins className="h-5 w-5 text-green" />
                <p className="mt-2 font-semibold">Payment on Delivery</p>
                <p className="mt-1 text-xs text-ink/55">Pay a {POD_FEE_PCT}% commitment fee online now, the balance when your companion arrives.</p>
              </button>
            </div>
            {payment === 'pod' && (
              <div className="mt-4 rounded-2xl bg-beige p-4 text-sm">
                <p className="flex justify-between"><span>Commitment fee due now ({POD_FEE_PCT}%)</span><b>{formatPrice(podFee)}</b></p>
                <p className="mt-1 flex justify-between"><span>Balance on delivery</span><b>{formatPrice(podBalance)}</b></p>
                <p className="mt-2 text-xs text-ink/50">Illustrative split — percentage is admin-configurable and verified server-side in Phase 5.</p>
              </div>
            )}
          </section>
        </div>

        {/* Summary */}
        <aside className="h-fit rounded-3xl border border-ink/10 bg-white p-6 lg:sticky lg:top-32">
          <h3 className="font-semibold">Your companions ({cart.length})</h3>
          <ul className="mt-4 space-y-3">
            {cart.map((a) => (
              <li key={a.id} className="flex items-center gap-3">
                <div className="h-14 w-16 shrink-0 overflow-hidden rounded-lg bg-beige"><AnimalImage src={a.images[0]} alt={a.name} /></div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{a.name}</p>
                  <p className="text-xs text-ink/55">{a.breedName}</p>
                </div>
                <p className="text-sm font-bold text-green">{formatPrice(a.price)}</p>
              </li>
            ))}
          </ul>
          {missing.length > 0 && (
            <p className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">
              {missing.map((m) => m.name).join(', ')} {missing.length === 1 ? 'is' : 'are'} no longer available — remove from cart to continue.
            </p>
          )}
          <dl className="mt-5 space-y-2.5 border-t border-ink/10 pt-4 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(subtotal)}</dd></div>
            <div className="flex justify-between"><dt>Delivery</dt><dd>{fee ? formatPrice(fee) : 'Free'}</dd></div>
            <div className="flex justify-between border-t border-ink/10 pt-3 text-base font-bold"><dt>Total</dt><dd className="text-green">{formatPrice(total)}</dd></div>
            {payment === 'pod' && <div className="flex justify-between text-orange-600"><dt>Due online now</dt><dd>{formatPrice(podFee)}</dd></div>}
          </dl>
          <Button type="submit" size="lg" className="mt-5 w-full" disabled={missing.length > 0}>
            <Lock className="h-4 w-4" /> {payment === 'bachs' ? 'Continue to Bachs (demo)' : 'Place order (demo)'}
          </Button>
        </aside>
      </form>
    </div>
  )
}
