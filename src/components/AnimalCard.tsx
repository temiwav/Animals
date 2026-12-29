import { Link } from 'react-router-dom'
import { Heart, ShieldCheck, ShoppingCart } from 'lucide-react'
import type { Animal } from '@/types'
import { Badge, Button } from '@/components/ui'
import { ageLabel, discountPct, formatPrice } from '@/lib/format'
import { useShop } from '@/store/shop'
import { cn } from '@/lib/utils'

export function AnimalImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={cn('h-full w-full object-cover', className)}
      onError={(e) => {
        e.currentTarget.src = '/paw.svg'
        e.currentTarget.classList.add('object-contain', 'p-12', 'bg-beige')
      }}
    />
  )
}

export function AnimalCard({ animal }: { animal: Animal }) {
  const { addToCart, toggleWishlist, wishlistIds, cartIds } = useShop()
  const pct = discountPct(animal)
  const wished = wishlistIds.includes(animal.id)
  const inCart = cartIds.includes(animal.id)
  const unavailable = animal.status !== 'available'

  return (
    <div className="group overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative aspect-[4/3] overflow-hidden bg-beige">
        <Link to={`/animal/${animal.id}`}>
          <AnimalImage src={animal.images[0]} alt={animal.name} className="transition duration-500 group-hover:scale-105" />
        </Link>
        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {pct && <Badge tone="orange">Save {pct}%</Badge>}
          {animal.bestseller && <Badge tone="green">Bestseller</Badge>}
          {animal.vetVerified && (
            <Badge tone="outline"><ShieldCheck className="h-3 w-3 text-green" /> Vet checked</Badge>
          )}
          {animal.status === 'reserved' && <Badge tone="neutral">Reserved</Badge>}
          {animal.status === 'sold' && <Badge tone="red">Sold</Badge>}
        </div>
        {animal.representativeImage && (
          <span className="absolute bottom-2 left-2 rounded-full bg-ink/70 px-2.5 py-1 text-[10px] font-medium text-white">
            Representative photo
          </span>
        )}
        <button
          onClick={() => toggleWishlist(animal.id)}
          aria-label="Toggle wishlist"
          className={cn(
            'absolute right-3 top-3 rounded-full bg-white/95 p-2.5 shadow transition hover:scale-110',
            wished && 'text-orange',
          )}
        >
          <Heart className={cn('h-4 w-4', wished && 'fill-orange')} />
        </button>
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <Link to={`/animal/${animal.id}`} className="font-semibold hover:text-green">{animal.name}</Link>
            <p className="mt-0.5 text-xs text-ink/55">
              {animal.breedName} · {animal.gender === 'male' ? 'Male' : 'Female'} · {ageLabel(animal.ageMonths)}
            </p>
          </div>
          <div className="text-right">
            <p className="font-bold text-green">{formatPrice(animal.price)}</p>
            {animal.originalPrice && animal.originalPrice > animal.price && (
              <p className="text-xs text-ink/45 line-through">{formatPrice(animal.originalPrice)}</p>
            )}
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <Link to={`/animal/${animal.id}`} className="btn-pill flex-1 border border-ink/15 bg-white px-4 py-2 text-xs text-ink hover:border-green hover:text-green">
            View Details
          </Link>
          <Button
            size="sm"
            className="flex-1"
            disabled={unavailable || inCart}
            onClick={() => addToCart(animal.id)}
          >
            <ShoppingCart className="h-4 w-4" />
            {inCart ? 'In cart' : unavailable ? 'Unavailable' : 'Add to cart'}
          </Button>
        </div>
      </div>
    </div>
  )
}
