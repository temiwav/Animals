import { Link } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { SectionHeading } from '@/components/ui'
import { AnimalCard } from '@/components/AnimalCard'
import { useAnimals } from '@/hooks/useCatalogue'

export default function Offers() {
  const { data: animals, isLoading, error } = useAnimals({ discounted: true })
  return (
    <div className="container-paw py-10">
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">Offers</h1>
      <p className="mt-1 text-ink/60">Companions currently listed at reduced adoption pricing.</p>
      <div className="mt-8">
        <SectionHeading title="Discounted animals" />
        {isLoading ? (
          <p className="flex items-center gap-2 py-10 text-ink/50"><Loader2 className="h-5 w-5 animate-spin" /> Loading offers…</p>
        ) : error ? (
          <p className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">Couldn't load offers — {(error as Error).message}</p>
        ) : animals.length ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {animals.map((a) => <AnimalCard key={a.id} animal={a} />)}
          </div>
        ) : (
          <div className="rounded-2xl border border-ink/10 bg-beige/50 p-8 text-center">
            <p className="font-display text-xl">No active offers right now</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink/55">Check back soon — or browse the full catalogue to find your companion.</p>
            <div className="mt-5 flex justify-center gap-3">
              <Link to="/dogs" className="btn-pill bg-green px-5 py-2 text-sm text-white">Browse dogs</Link>
              <Link to="/cats" className="btn-pill border border-ink/15 bg-white px-5 py-2 text-sm">Browse cats</Link>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
