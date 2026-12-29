import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Lock, Truck, Zap, Store, CreditCard, HandCoins, Loader2, CheckCircle2, AlertCircle, MapPin } from 'lucide-react'
import { Button, Field, Input, Select } from '@/components/ui'
import { AnimalImage } from '@/components/AnimalCard'
import { formatPrice } from '@/lib/format'
import { useShop } from '@/store/shop'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'
import { DESTINATIONS, regionsFor } from '@/data/countries'
import { deliveryFeeCents, podSplit, DELIVERY_ESTIMATES, type DeliveryMethod } from '@/lib/pricing'
import { validateCheckout, EMPTY_CHECKOUT, type CheckoutForm } from '@/lib/checkout'
import { fetchBusinessSettings } from '@/services/settings'
import { orderService } from '@/services/orders'
import { callApi, ApiError } from '@/services/api'
import { paymentService } from '@/services/payments'

const METHODS: { id: DeliveryMethod; icon: typeof Truck; label: string }[] = [
  { id: 'standard', icon: Truck, label: 'Standard Delivery' },
  { id: 'express', icon: Zap, label: 'Express Delivery' },
  { id: 'pickup', icon: Store, label: 'Store Pickup' },
]

interface CouponResult { valid: boolean; discountCents: number; message: string }

export default function Checkout() {
  const { cart, subtotal, clearCart, displayCurrency } = useShop()
  const { user, profile } = useAuth()
  const [delivery, setDelivery] = useState<DeliveryMethod>('standard')
  const [payment, setPayment] = useState<'bachs' | 'pod'>('bachs')
  const [form, setForm] = useState<CheckoutForm>(() => ({
    ...EMPTY_CHECKOUT,
    name: profile?.displayName ?? '',
    email: user?.email ?? '',
  }))
  const [errors, setErrors] = useState<Partial<Record<keyof CheckoutForm, string>>>({})
  const [coupon, setCoupon] = useState('')
  const [couponResult, setCouponResult] = useState<CouponResult | null>(null)
  const [couponBusy, setCouponBusy] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [order, setOrder] = useState<{ code: string; totalCents: number; orderId?: string } | null>(null)
  const idempotencyKey = useRef(crypto.randomUUID())

  const { data: settings } = useQuery({ queryKey: ['businessSettings'], queryFn: fetchBusinessSettings, staleTime: 10 * 60_000 })
  const fees = settings?.deliveryFees ?? { standardFeeCents: 4900, expressMultiplier: 2, pickupFeeCents: 0 }
  const podPct = settings?.podCommitmentPct ?? null

  const fee = deliveryFeeCents(delivery, fees)
  const discountCents = couponResult?.valid ? couponResult.discountCents : 0
  const subtotalCents = Math.round(subtotal * 100)
  const totalCents = Math.max(0, subtotalCents - discountCents + fee)
  const pod = podPct != null ? podSplit(totalCents, podPct) : null

  const set = (k: keyof CheckoutForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm((f) => {
      const next = { ...f, [k]: e.target.value }
      if (k === 'country') next.region = '' // reset region when country changes
      return next
    })
  }

  const regions = regionsFor(form.country)

  const applyCoupon = async () => {
    if (!coupon.trim()) return
    setCouponBusy(true); setCouponResult(null)
    try {
      const res = await callApi<{ couponCode: string; subtotalCents: number },
        { discountCents: number; discountId: string }>('calculateDiscount', {
        couponCode: coupon.trim(), subtotalCents,
      })
      setCouponResult({ valid: true, discountCents: res.discountCents, message: `Applied — ${formatPrice(res.discountCents / 100)} off` })
    } catch (err) {
      const status = (err as ApiError)?.status
      setCouponResult({
        valid: false, discountCents: 0,
        message: status === 503 || status === undefined
          ? 'Coupon validation is temporarily unavailable — try again shortly.'
          : 'Invalid or expired coupon.',
      })
    } finally {
      setCouponBusy(false)
    }
  }

  const missing = useMemo(() => cart.filter((a) => a.status !== 'available'), [cart])

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const e = validateCheckout(form, delivery)
    setErrors(e); setSubmitError(null)
    if (Object.keys(e).length || missing.length) return
    setSubmitting(true)
    try {
      const res = await orderService.createOrder({
        animalIds: cart.map((a) => a.uuid ?? a.id),
        deliveryMethod: delivery,
        recipientName: delivery === 'pickup' ? form.name : form.recipient,
        email: form.email,
        phone: form.phone,
        notes: [form.instructions, form.notes].filter(Boolean).join(' — ') || undefined,
        paymentMethod: payment,
        couponCode: couponResult?.valid ? coupon.trim() : undefined,
        deliveryAddress: delivery === 'pickup' ? undefined : {
          recipient: form.recipient, country: form.country, region: form.region,
          street: form.street, city: form.city, postal: form.postal,
          landmark: form.landmark, instructions: form.instructions,
        },
        idempotencyKey: idempotencyKey.current,
      })
      // Both payment methods collect money online via Bachs (full amount, or
      // the POD commitment fee) — initialize and hand off to hosted checkout.
      try {
        const init = await paymentService.initialize(res.orderId)
        clearCart()
        window.location.assign(init.checkoutUrl)
        return
      } catch (initErr) {
        // Order exists and animals are reserved; payment can be retried from
        // the orders page. Only fall back to the confirmation screen when the
        // payments backend isn't deployed yet.
        const s = (initErr as ApiError)?.status
        if (s !== 503 && s !== 502) throw initErr
      }
      setOrder({ code: res.orderCode, totalCents: res.totalCents, orderId: res.orderId })
      clearCart()
    } catch (err) {
      const status = (err as ApiError)?.status
      const msg = (err as Error)?.message ?? ''
      setSubmitError(
        status === 503 || status === 404
          ? 'Order processing is not yet live — the order service is awaiting backend deployment. Your cart has not been charged or submitted.'
          : status === 409 || msg.includes('available') || msg.includes('reserved')
            ? 'One or more animals are no longer available. Please review your cart.'
            : 'Could not place the order. No payment was taken — please try again.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  if (order) {
    return (
      <div className="container-paw max-w-2xl py-16 text-center">
        <div className="rounded-3xl border border-ink/10 bg-white p-10">
          <CheckCircle2 className="mx-auto h-12 w-12 text-green" />
          <h1 className="font-display mt-4 text-3xl font-semibold">Order {order.code} received</h1>
          <p className="mt-3 text-ink/65">
            Your order was created and the {cart.length === 1 ? 'animal is' : 'animals are'} reserved for you.
            {payment === 'pod' && pod && <> Commitment fee due now: <b>{formatPrice(pod.commitmentCents / 100)}</b>.</>}
          </p>
          <p className="mt-2 text-xs text-ink/50">Payment was not completed — you can finish it from your order page once the payment service is live.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/orders" className="btn-pill bg-green text-white">View order</Link>
            <Link to="/shop" className="btn-pill border border-ink/15">Back to shop</Link>
          </div>
        </div>
      </div>
    )
  }

  if (cart.length === 0) {
    return (
      <div className="container-paw py-20 text-center">
        <h1 className="font-display text-2xl">Your cart is empty</h1>
        <Link to="/shop" className="btn-pill mt-4 bg-green text-white">Meet the animals</Link>
      </div>
    )
  }

  return (
    <div className="container-paw py-10">
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">Checkout</h1>
      <p className="mt-1 text-sm text-ink/55">Prices and availability are re-validated by the server — the browser total is an estimate.</p>

      <form onSubmit={submit} noValidate className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-8">
          <section className="rounded-3xl border border-ink/10 bg-white p-6 sm:p-8">
            <h2 className="font-display text-xl font-semibold">Your details</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Full name" error={errors.name}><Input value={form.name} onChange={set('name')} placeholder="Jane Doe" /></Field>
              <Field label="Phone number" error={errors.phone}><Input value={form.phone} onChange={set('phone')} placeholder="+1 555 000 0000" /></Field>
              <div className="sm:col-span-2"><Field label="Email" error={errors.email}><Input type="email" value={form.email} onChange={set('email')} placeholder="jane@example.com" /></Field></div>
            </div>
          </section>

          <section className="rounded-3xl border border-ink/10 bg-white p-6 sm:p-8">
            <h2 className="font-display text-xl font-semibold">Delivery</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {METHODS.map(({ id, icon: Icon, label }) => (
                <button key={id} type="button" onClick={() => setDelivery(id)}
                  className={cn('rounded-2xl border p-4 text-left transition', delivery === id ? 'border-green bg-green/5 ring-2 ring-green/20' : 'border-ink/15 hover:border-green/50')}>
                  <Icon className="h-5 w-5 text-green" />
                  <p className="mt-2 text-sm font-semibold">{label}</p>
                  <p className="text-xs text-ink/55">{DELIVERY_ESTIMATES[id]}</p>
                  <p className="mt-1 text-xs font-bold text-green">{deliveryFeeCents(id, fees) ? formatPrice(deliveryFeeCents(id, fees) / 100) : 'Free'}</p>
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-ink/50">Estimates, not guarantees — live-animal transport eligibility is validated by destination.</p>
          </section>

          {delivery !== 'pickup' && (
            <section className="rounded-3xl border border-ink/10 bg-white p-6 sm:p-8">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold">Delivery address</h2>
                <span className="flex items-center gap-1 text-xs text-ink/45"><MapPin className="h-3.5 w-3.5" /> Maps autocomplete pending API key</span>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <Field label="Recipient name" error={errors.recipient}><Input value={form.recipient} onChange={set('recipient')} /></Field>
                <Field label="Country" error={errors.country}>
                  <Select value={form.country} onChange={set('country')}>
                    <option value="">Select country</option>
                    {DESTINATIONS.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                  </Select>
                </Field>
                <Field label="State / region" error={errors.region}>
                  {regions.length ? (
                    <Select value={form.region} onChange={set('region')}>
                      <option value="">Select region</option>
                      {regions.map((r) => <option key={r}>{r}</option>)}
                    </Select>
                  ) : (
                    <Input value={form.region} onChange={set('region')} placeholder="State / county / region" />
                  )}
                </Field>
                <Field label="City / area" error={errors.city}><Input value={form.city} onChange={set('city')} /></Field>
                <div className="sm:col-span-2"><Field label="Street address" error={errors.street}><Input value={form.street} onChange={set('street')} /></Field></div>
                <Field label="Postal code" error={errors.postal}><Input value={form.postal} onChange={set('postal')} /></Field>
                <Field label="Landmark (optional)"><Input value={form.landmark} onChange={set('landmark')} /></Field>
                <div className="sm:col-span-2"><Field label="Delivery instructions (optional)"><textarea className="input-field" rows={2} value={form.instructions} onChange={set('instructions')} /></Field></div>
                <div className="sm:col-span-2"><Field label="Order notes (optional)"><textarea className="input-field" rows={2} value={form.notes} onChange={set('notes')} /></Field></div>
              </div>
            </section>
          )}

          <section className="rounded-3xl border border-ink/10 bg-white p-6 sm:p-8">
            <h2 className="font-display text-xl font-semibold">Payment</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => setPayment('bachs')}
                className={cn('rounded-2xl border p-5 text-left transition', payment === 'bachs' ? 'border-green bg-green/5 ring-2 ring-green/20' : 'border-ink/15 hover:border-green/50')}>
                <CreditCard className="h-5 w-5 text-green" />
                <p className="mt-2 font-semibold">Pay online — Bachs</p>
                <p className="mt-1 text-xs text-ink/55">Secure hosted checkout — card, bank transfer or mobile money via Bachs.</p>
              </button>
              <button type="button" onClick={() => setPayment('pod')}
                className={cn('rounded-2xl border p-5 text-left transition', payment === 'pod' ? 'border-green bg-green/5 ring-2 ring-green/20' : 'border-ink/15 hover:border-green/50')}>
                <HandCoins className="h-5 w-5 text-green" />
                <p className="mt-2 font-semibold">Payment on Delivery</p>
                <p className="mt-1 text-xs text-ink/55">
                  {podPct != null ? `Pay a ${podPct}% commitment fee online now, the balance on arrival.` : 'Commitment fee percentage pending owner configuration.'}
                </p>
              </button>
            </div>
            {payment === 'pod' && pod && (
              <div className="mt-4 rounded-2xl bg-beige p-4 text-sm">
                <p className="flex justify-between"><span>Commitment fee due now ({podPct}%)</span><b>{formatPrice(pod.commitmentCents / 100)}</b></p>
                <p className="mt-1 flex justify-between"><span>Balance on delivery</span><b>{formatPrice(pod.balanceCents / 100)}</b></p>
              </div>
            )}
          </section>
        </div>

        <aside className="h-fit rounded-3xl border border-ink/10 bg-white p-6 lg:sticky lg:top-32">
          <h3 className="font-semibold">Your companions ({cart.length})</h3>
          <ul className="mt-4 space-y-3">
            {cart.map((a) => (
              <li key={a.id} className="flex items-center gap-3">
                <div className="h-14 w-16 shrink-0 overflow-hidden rounded-lg bg-beige"><AnimalImage src={a.images[0]} alt={a.name} /></div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{a.name}</p>
                  <p className="text-xs text-ink/55">{a.breedName} · {a.id}</p>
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

          <div className="mt-5 border-t border-ink/10 pt-4">
            <label className="label">Coupon code</label>
            <div className="flex gap-2">
              <Input value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="Enter code" className="flex-1" />
              <Button type="button" variant="outline" size="sm" onClick={applyCoupon} disabled={couponBusy || !coupon.trim()}>
                {couponBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Apply'}
              </Button>
            </div>
            {couponResult && (
              <p className={`mt-2 text-xs ${couponResult.valid ? 'text-green' : 'text-red-600'}`}>{couponResult.message}</p>
            )}
          </div>

          <dl className="mt-5 space-y-2.5 border-t border-ink/10 pt-4 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(subtotalCents / 100)}</dd></div>
            {discountCents > 0 && <div className="flex justify-between text-orange-600"><dt>Coupon</dt><dd>−{formatPrice(discountCents / 100)}</dd></div>}
            <div className="flex justify-between"><dt>Delivery</dt><dd>{fee ? formatPrice(fee / 100) : 'Free'}</dd></div>
            <div className="flex justify-between border-t border-ink/10 pt-3 text-base font-bold"><dt>Estimated total</dt><dd className="text-green">{formatPrice(totalCents / 100)}</dd></div>
            {payment === 'pod' && pod && <div className="flex justify-between text-orange-600"><dt>Due online now</dt><dd>{formatPrice(pod.commitmentCents / 100)}</dd></div>}
          </dl>
          {submitError && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{submitError}</p>
          )}
          <Button type="submit" size="lg" className="mt-5 w-full" disabled={submitting || missing.length > 0}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            {payment === 'bachs' ? 'Place order — pay with Bachs' : pod ? `Place order — pay ${formatPrice(pod.commitmentCents / 100)} now` : 'Place order'}
          </Button>
          <p className="mt-2 text-center text-[11px] text-ink/45">Availability, totals and discounts are re-checked server-side before the order is recorded.</p>
          {displayCurrency !== 'USD' && (
            <p className="mt-1 text-center text-[11px] text-ink/45">{displayCurrency} amounts are indicative — your order is charged in USD.</p>
          )}
        </aside>
      </form>
    </div>
  )
}
