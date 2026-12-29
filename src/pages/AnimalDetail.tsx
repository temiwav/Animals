import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Heart, Loader2, MapPin, ShieldCheck, ShieldQuestion, ShoppingCart, Syringe, Stethoscope, FileCheck2, Microchip, Scale, Palette, Ruler, Zap } from 'lucide-react'
import { AnimalCard, AnimalImage } from '@/components/AnimalCard'
import { Badge, Button, SectionHeading } from '@/components/ui'
import { useAnimal, useAnimals, useBreeds } from '@/hooks/useCatalogue'
import { useDocumentMeta } from '@/hooks/useDocumentMeta'
import { ageLabel, discountPct, formatPrice } from '@/lib/format'
import { useShop } from '@/store/shop'
import { cn } from '@/lib/utils'

export default function AnimalDetail() {
  const { id } = useParams()
  const { data: animal, isLoading } = useAnimal(id)
  const { data: allAnimals } = useAnimals(animal ? { category: animal.category } : {})
  const { data: allBreeds } = useBreeds()
  const [img, setImg] = useState(0)
  const { addToCart, toggleWishlist, wishlistIds, cartIds } = useShop()
  useDocumentMeta(animal ? {
    title: `${animal.name} — ${animal.breedName ?? 'PawMart'} | PawMart`,
    description: animal.description?.slice(0, 160) || `${animal.breedName ?? ''} ${animal.category} for adoption on PawMart.`,
    image: animal.images?.[0],
  } : null)

  if (isLoading) {
    return <div className="container-paw flex justify-center py-24 text-ink/55"><Loader2 className="h-6 w-6 animate-spin" /></div>
  }

  if (!animal) {
    return (
      <div className="container-paw py-20 text-center">
        <h1 className="font-display text-2xl">Animal not found</h1>
        <Link to="/shop" className="btn-pill mt-4 bg-green text-white">Back to shop</Link>
      </div>
    )
  }

  const breed = allBreeds.find((b) => b.slug === animal.breedSlug)
  const pct = discountPct(animal)
  const wished = wishlistIds.includes(animal.id)
  const inCart = cartIds.includes(animal.id)
  const unavailable = animal.status !== 'available'
  const related = allAnimals.filter((a) => a.id !== animal.id && a.breedSlug === animal.breedSlug).concat(
    allAnimals.filter((a) => a.id !== animal.id && a.breedSlug !== animal.breedSlug && a.category === animal.category),
  ).slice(0, 4)

  const facts = [
    { icon: Scale, label: 'Weight', value: `${animal.weightKg} kg` },
    { icon: Palette, label: 'Colour', value: animal.colour },
    { icon: Ruler, label: 'Size', value: animal.sizeClass },
    { icon: Zap, label: 'Gender', value: animal.gender === 'male' ? 'Male' : 'Female' },
  ]
  const medDocs = [
    { icon: Syringe, label: 'Vaccination record', ok: animal.vaccinated },
    { icon: Stethoscope, label: 'Veterinary examination', ok: animal.vetVerified },
    { icon: Microchip, label: 'Microchip registration', ok: animal.microchipped },
    { icon: FileCheck2, label: 'Health certificate', ok: animal.vetVerified },
  ]

  return (
    <div className="container-paw py-8">
      <Link to="/shop" className="inline-flex items-center gap-1.5 text-sm text-ink/60 hover:text-green"><ArrowLeft className="h-4 w-4" /> Back to shop</Link>

      <div className="mt-5 grid gap-10 lg:grid-cols-2">
        {/* Gallery */}
        <div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-beige">
            <AnimalImage src={animal.images[img]} alt={animal.name} />
            <div className="absolute left-4 top-4 flex gap-2">
              {pct && <Badge tone="orange">Save {pct}%</Badge>}
              {animal.status !== 'available' && <Badge tone={animal.status === 'sold' ? 'red' : 'neutral'}>{animal.status}</Badge>}
            </div>
          </div>
          {animal.images.length > 1 && (
            <div className="mt-3 flex gap-3">
              {animal.images.map((src, i) => (
                <button key={src} onClick={() => setImg(i)} className={cn('h-20 w-24 overflow-hidden rounded-xl border-2 bg-beige', i === img ? 'border-green' : 'border-transparent')}>
                  <AnimalImage src={src} alt={`${animal.name} photo ${i + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {animal.vetVerified ? (
              <Badge tone="green"><ShieldCheck className="h-3 w-3" /> Vet verified</Badge>
            ) : (
              <Badge tone="outline"><ShieldQuestion className="h-3 w-3" /> Verification pending</Badge>
            )}
            <Badge tone="outline">ID {animal.id}</Badge>
          </div>
          <h1 className="font-display mt-3 text-4xl font-semibold">{animal.name}</h1>
          <p className="mt-1 text-ink/60">
            <Link to={`/shop?breed=${animal.breedSlug}`} className="font-medium text-green hover:underline">{animal.breedName}</Link>
            {' '}· {ageLabel(animal.ageMonths)} · <MapPin className="inline h-4 w-4" /> {animal.location}
          </p>
          {animal.representativeImage && (
            <p className="mt-2 rounded-lg bg-beige/60 px-3 py-2 text-xs text-ink/60">
              Photos shown are representative of this breed — photographs of the actual animal will be added soon.
            </p>
          )}

          <div className="mt-5 flex items-baseline gap-3">
            <span className="text-3xl font-bold text-green">{formatPrice(animal.price)}</span>
            {animal.originalPrice && animal.originalPrice > animal.price && (
              <span className="text-lg text-ink/45 line-through">{formatPrice(animal.originalPrice)}</span>
            )}
          </div>

          <p className="mt-5 leading-relaxed text-ink/75">{animal.description}</p>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="rounded-2xl border border-ink/10 bg-white p-3 text-center">
                <Icon className="mx-auto h-5 w-5 text-green" />
                <p className="mt-1.5 text-xs text-ink/50">{label}</p>
                <p className="text-sm font-semibold capitalize">{value}</p>
              </div>
            ))}
          </div>

          <div className="mt-7 flex flex-wrap gap-3">
            <Button size="lg" disabled={unavailable || inCart} onClick={() => addToCart(animal.id)}>
              <ShoppingCart className="h-5 w-5" /> {inCart ? 'In your cart' : unavailable ? `Currently ${animal.status}` : 'Add to Cart'}
            </Button>
            <Link to="/checkout" className={cn('btn-pill bg-orange text-white hover:bg-orange-600', (unavailable) && 'pointer-events-none opacity-50')} onClick={() => addToCart(animal.id)}>
              Buy Now
            </Link>
            <Button size="lg" variant="outline" onClick={() => toggleWishlist(animal.id)}>
              <Heart className={cn('h-5 w-5', wished && 'fill-orange text-orange')} /> {wished ? 'Saved' : 'Wishlist'}
            </Button>
          </div>
          {unavailable && <p className="mt-3 text-sm text-ink/55">This animal is {animal.status}. Each PawMart animal is individually inventoried and can only join one family.</p>}
        </div>
      </div>

      {/* Breed info */}
      {breed && (
        <div className="mt-12 rounded-3xl border border-ink/10 bg-white p-7">
          <h2 className="font-display text-xl font-semibold">About the {breed.name}</h2>
          <p className="mt-2 text-sm text-ink/65">Origin: {breed.origin} · Typical size: {breed.sizeClass} · Temperament: {breed.temperament.join(', ')}</p>
        </div>
      )}

      {/* Medical documentation */}
      <div className="mt-8 rounded-3xl bg-beige p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold">Medical documentation</h2>
            <p className="mt-1 text-sm text-ink/60">{animal.healthSummary}</p>
          </div>
          <Badge tone={animal.vetVerified ? 'green' : 'outline'}>{animal.vetVerified ? 'Records verified' : 'Verification in progress'}</Badge>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {medDocs.map(({ icon: Icon, label, ok }) => (
            <div key={label} className="flex items-center gap-3 rounded-2xl bg-white p-4">
              <Icon className={cn('h-5 w-5', ok ? 'text-green' : 'text-ink/30')} />
              <div>
                <p className="text-sm font-medium">{label}</p>
                <p className={cn('text-xs', ok ? 'text-green' : 'text-ink/45')}>{ok ? 'On file' : 'Pending'}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-ink/50">Verified veterinary documents are shared securely with adopters via signed, time-limited links after purchase. Demonstration data is never presented as genuine certification.</p>
      </div>

      {/* Related */}
      <div className="mt-14">
        <SectionHeading title="You may also like" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {related.map((a) => <AnimalCard key={a.id} animal={a} />)}
        </div>
      </div>
    </div>
  )
}
