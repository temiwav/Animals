import { Link, Navigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { AnimalImage } from '@/components/AnimalCard'
import { SectionHeading, Badge } from '@/components/ui'
import { useAnimals, useBreeds } from '@/hooks/useCatalogue'
import type { Breed } from '@/types'
import { useParams } from 'react-router-dom'

export function BreedGrid({ list }: { list: Breed[] }) {
  const { data: animals } = useAnimals()
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {list.map((b) => {
        const count = animals.filter((a) => a.breedSlug === b.slug).length
        return (
          <Link key={b.id} to={`/shop?breed=${b.slug}`} className="group overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-card">
            <div className="relative aspect-[4/3] bg-beige">
              <AnimalImage src={b.image} alt={b.name} className="transition duration-500 group-hover:scale-105" />
              {count > 0 && <Badge tone="green" className="absolute left-3 top-3">{count} available</Badge>}
            </div>
            <div className="p-4">
              <div className="flex items-center justify-between">
                <p className="font-semibold group-hover:text-green">{b.name}</p>
                <ArrowRight className="h-4 w-4 text-ink/40 transition group-hover:translate-x-1 group-hover:text-green" />
              </div>
              <p className="mt-0.5 text-xs text-ink/55">{b.origin} · {b.temperament.slice(0, 2).join(' · ')}</p>
            </div>
          </Link>
        )
      })}
    </div>
  )
}

export default function Breeds() {
  const { data: allBreeds } = useBreeds()
  const dogBreeds = allBreeds.filter((b) => b.category === 'dog')
  const catBreeds = allBreeds.filter((b) => b.category === 'cat')
  return (
    <div className="container-paw py-10">
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">Explore breeds</h1>
      <p className="mt-1 text-ink/60">Learn about each breed, then meet the animals waiting for you.</p>
      <div id="dogs" className="mt-10 scroll-mt-32">
        <SectionHeading title="Dog breeds" />
        <BreedGrid list={dogBreeds} />
      </div>
      <div id="cats" className="mt-12 scroll-mt-32">
        <SectionHeading title="Cat breeds" />
        <BreedGrid list={catBreeds} />
      </div>
    </div>
  )
}

export function BreedLanding() {
  const { slug } = useParams()
  return <Navigate to={`/shop?breed=${slug}`} replace />
}
