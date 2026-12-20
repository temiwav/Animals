import { SectionHeading } from '@/components/ui'
import { AnimalCard } from '@/components/AnimalCard'
import { discountedAnimals } from '@/data/animals'

export default function Offers() {
  return (
    <div className="container-paw py-10">
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">Offers</h1>
      <p className="mt-1 text-ink/60">Companions currently listed at reduced adoption pricing.</p>
      <div className="mt-8">
        <SectionHeading title="Discounted animals" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {discountedAnimals.map((a) => <AnimalCard key={a.id} animal={a} />)}
        </div>
      </div>
    </div>
  )
}
