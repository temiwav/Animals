import { Link } from 'react-router-dom'
import { ArrowRight, ShoppingCart, Trash2, BookmarkPlus } from 'lucide-react'
import { AnimalImage } from '@/components/AnimalCard'
import { Badge, Button, SectionHeading } from '@/components/ui'
import { ageLabel, discountPct, formatPrice } from '@/lib/format'
import { useShop } from '@/store/shop'

export default function Cart() {
  const { cart, saved, removeFromCart, saveForLater, moveToCart, subtotal, displayCurrency } = useShop()
  const savings = cart.reduce((s, a) => s + (a.originalPrice ? a.originalPrice - a.price : 0), 0)
  const delivery = 0 // estimated at checkout — delivery fee set per destination in later phases
  const total = subtotal + delivery

  const Row = ({ a, savedRow }: { a: (typeof cart)[number]; savedRow?: boolean }) => (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-ink/10 bg-white p-4 sm:flex-nowrap">
      <Link to={`/animal/${a.id}`} className="h-24 w-28 shrink-0 overflow-hidden rounded-xl bg-beige">
        <AnimalImage src={a.images[0]} alt={a.name} />
      </Link>
      <div className="min-w-0 flex-1">
        <Link to={`/animal/${a.id}`} className="font-semibold hover:text-green">{a.name}</Link>
        <p className="text-sm text-ink/55">{a.breedName} · {a.gender === 'male' ? 'Male' : 'Female'} · {ageLabel(a.ageMonths)} · ID {a.id}</p>
        {discountPct(a) && <Badge tone="orange" className="mt-1">Save {discountPct(a)}%</Badge>}
        {a.status !== 'available' && <Badge tone="red" className="mt-1">No longer available</Badge>}
      </div>
      <div className="text-right">
        <p className="font-bold text-green">{formatPrice(a.price)}</p>
        {a.originalPrice && a.originalPrice > a.price && <p className="text-xs text-ink/45 line-through">{formatPrice(a.originalPrice)}</p>}
      </div>
      <div className="flex gap-2">
        {savedRow ? (
          <Button size="sm" disabled={a.status !== 'available'} onClick={() => moveToCart(a.id)}><ShoppingCart className="h-4 w-4" /> Move to cart</Button>
        ) : (
          <Button size="sm" variant="outline" onClick={() => saveForLater(a.id)}><BookmarkPlus className="h-4 w-4" /> Save for later</Button>
        )}
        <Button size="sm" variant="outline" onClick={() => removeFromCart(a.id)} aria-label="Remove"><Trash2 className="h-4 w-4" /></Button>
      </div>
    </div>
  )

  return (
    <div className="container-paw py-10">
      <SectionHeading title="Your cart" sub="Each PawMart animal is unique — items in your cart aren't reserved until checkout." />
      {cart.length === 0 && saved.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-ink/20 bg-white p-16 text-center">
          <ShoppingCart className="mx-auto h-10 w-10 text-ink/25" />
          <p className="font-display mt-4 text-xl">Your cart is empty</p>
          <Link to="/shop" className="btn-pill mt-6 bg-green text-white">Meet the animals</Link>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            {cart.map((a) => <Row key={a.id} a={a} />)}
            {saved.length > 0 && (
              <>
                <h3 className="pt-4 font-semibold text-ink/70">Saved for later</h3>
                {saved.map((a) => <Row key={a.id} a={a} savedRow />)}
              </>
            )}
          </div>
          <aside className="h-fit rounded-2xl border border-ink/10 bg-white p-6 lg:sticky lg:top-32">
            <h3 className="font-semibold">Order summary</h3>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between"><dt>Subtotal ({cart.length} {cart.length === 1 ? 'animal' : 'animals'})</dt><dd className="font-medium">{formatPrice(subtotal)}</dd></div>
              {savings > 0 && <div className="flex justify-between text-orange-600"><dt>Discount savings</dt><dd>−{formatPrice(savings)}</dd></div>}
              <div className="flex justify-between"><dt>Estimated delivery</dt><dd className="text-ink/50">Calculated at checkout</dd></div>
              <div className="flex justify-between border-t border-ink/10 pt-3 text-base font-bold"><dt>Total</dt><dd className="text-green">{formatPrice(total)}</dd></div>
            </dl>
            {displayCurrency !== 'USD' && (
              <p className="mt-2 text-[11px] text-ink/45">Amounts in {displayCurrency} are indicative conversions — checkout charges in USD.</p>
            )}
            <Link to="/checkout" className={`btn-pill mt-5 w-full bg-green text-white hover:bg-green-deep ${cart.length === 0 && 'pointer-events-none opacity-50'}`}>
              Proceed to checkout <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/shop" className="mt-3 block text-center text-sm font-medium text-green hover:underline">Continue shopping</Link>
          </aside>
        </div>
      )}
    </div>
  )
}
