import { Link } from 'react-router-dom'
import { Heart, ShoppingCart, Trash2 } from 'lucide-react'
import { AnimalImage } from '@/components/AnimalCard'
import { Badge, Button, SectionHeading } from '@/components/ui'
import { ageLabel, formatPrice } from '@/lib/format'
import { useShop } from '@/store/shop'

export default function Wishlist() {
  const { wishlist, toggleWishlist, moveToCart, cartIds } = useShop()

  return (
    <div className="container-paw py-10">
      <SectionHeading title="Your wishlist" sub="Companions you're keeping an eye on." />
      {wishlist.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-ink/20 bg-white p-16 text-center">
          <Heart className="mx-auto h-10 w-10 text-ink/25" />
          <p className="font-display mt-4 text-xl">Nothing saved yet</p>
          <p className="mt-1 text-sm text-ink/55">Tap the heart on any animal to keep them here.</p>
          <Link to="/shop" className="btn-pill mt-6 bg-green text-white">Continue shopping</Link>
        </div>
      ) : (
        <div className="space-y-4">
          {wishlist.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-ink/10 bg-white p-4 sm:flex-nowrap">
              <Link to={`/animal/${a.id}`} className="h-24 w-28 shrink-0 overflow-hidden rounded-xl bg-beige">
                <AnimalImage src={a.images[0]} alt={a.name} />
              </Link>
              <div className="min-w-0 flex-1">
                <Link to={`/animal/${a.id}`} className="font-semibold hover:text-green">{a.name}</Link>
                <p className="text-sm text-ink/55">{a.breedName} · {a.gender === 'male' ? 'Male' : 'Female'} · {ageLabel(a.ageMonths)}</p>
                {a.status !== 'available' && <Badge tone="neutral" className="mt-1">{a.status}</Badge>}
              </div>
              <p className="font-bold text-green">{formatPrice(a.price)}</p>
              <div className="flex gap-2">
                <Button size="sm" disabled={a.status !== 'available' || cartIds.includes(a.id)} onClick={() => moveToCart(a.id)}>
                  <ShoppingCart className="h-4 w-4" /> {cartIds.includes(a.id) ? 'In cart' : 'Move to cart'}
                </Button>
                <Button size="sm" variant="outline" onClick={() => toggleWishlist(a.id)} aria-label="Remove"><Trash2 className="h-4 w-4" /></Button>
              </div>
            </div>
          ))}
          <Link to="/shop" className="inline-block text-sm font-medium text-green hover:underline">← Continue shopping</Link>
        </div>
      )}
    </div>
  )
}
