import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { AnimalCard } from '@/components/AnimalCard'
import { Input, Select, Button, Badge } from '@/components/ui'
import { useAnimals, useBreeds } from '@/hooks/useCatalogue'
import type { Category, Gender } from '@/types'
import { Loader2 } from 'lucide-react'

type Sort = 'newest' | 'price-asc' | 'price-desc' | 'age'

export function Catalogue({ fixedCategory, title, sub }: { fixedCategory?: Category; title?: string; sub?: string }) {
  const [params, setParams] = useSearchParams()
  const { data: animals, isLoading, error, isDemo } = useAnimals({ category: fixedCategory })
  const { data: allBreeds } = useBreeds()
  const [q, setQ] = useState(params.get('q') ?? '')
  const breedParam = params.get('breed') ?? ''
  const [breed, setBreed] = useState(breedParam)
  const [gender, setGender] = useState<Gender | ''>('')
  const [ageBand, setAgeBand] = useState('') // '' | '<6' | '6-12' | '12+'
  const [maxPrice, setMaxPrice] = useState(2500)
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState<Sort>('newest')
  const [showFilters, setShowFilters] = useState(false)

  const visibleBreeds = allBreeds.filter((b) => !fixedCategory || b.category === fixedCategory)

  const results = useMemo(() => {
    let list = animals.filter((a) => !fixedCategory || a.category === fixedCategory)
    const term = q.trim().toLowerCase()
    if (term)
      list = list.filter(
        (a) => a.name.toLowerCase().includes(term) || a.id.toLowerCase().includes(term) || a.breedName.toLowerCase().includes(term),
      )
    if (breed) list = list.filter((a) => a.breedSlug === breed)
    if (gender) list = list.filter((a) => a.gender === gender)
    if (ageBand === '<6') list = list.filter((a) => a.ageMonths < 6)
    if (ageBand === '6-12') list = list.filter((a) => a.ageMonths >= 6 && a.ageMonths < 12)
    if (ageBand === '12+') list = list.filter((a) => a.ageMonths >= 12)
    list = list.filter((a) => a.price <= maxPrice)
    if (status) list = list.filter((a) => a.status === status)
    switch (sort) {
      case 'price-asc': list = [...list].sort((a, b) => a.price - b.price); break
      case 'price-desc': list = [...list].sort((a, b) => b.price - a.price); break
      case 'age': list = [...list].sort((a, b) => a.ageMonths - b.ageMonths); break
      default: list = [...list].sort((a, b) => b.listedAt.localeCompare(a.listedAt))
    }
    return list
  }, [fixedCategory, q, breed, gender, ageBand, maxPrice, status, sort])

  const applyBreed = (v: string) => {
    setBreed(v)
    const next = new URLSearchParams(params)
    v ? next.set('breed', v) : next.delete('breed')
    setParams(next, { replace: true })
  }

  const clearAll = () => { setQ(''); applyBreed(''); setGender(''); setAgeBand(''); setMaxPrice(2500); setStatus(''); setSort('newest') }

  const filters = (
    <div className="space-y-5">
      <div>
        <label className="label">Search</label>
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, breed or ID" className="pl-10" />
        </div>
      </div>
      <div>
        <label className="label">Breed</label>
        <Select value={breed} onChange={(e) => applyBreed(e.target.value)}>
          <option value="">All breeds</option>
          {visibleBreeds.map((b) => <option key={b.id} value={b.slug}>{b.name}</option>)}
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Gender</label>
          <Select value={gender} onChange={(e) => setGender(e.target.value as Gender | '')}>
            <option value="">Any</option><option value="male">Male</option><option value="female">Female</option>
          </Select>
        </div>
        <div>
          <label className="label">Age</label>
          <Select value={ageBand} onChange={(e) => setAgeBand(e.target.value)}>
            <option value="">Any</option><option value="<6">Under 6 mo</option><option value="6-12">6–12 mo</option><option value="12+">1 year+</option>
          </Select>
        </div>
      </div>
      <div>
        <label className="label">Max price — ${maxPrice.toLocaleString()}</label>
        <input type="range" min={500} max={2500} step={50} value={maxPrice} onChange={(e) => setMaxPrice(+e.target.value)} className="w-full accent-green" />
      </div>
      <div>
        <label className="label">Availability</label>
        <Select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Any</option><option value="available">Available</option><option value="reserved">Reserved</option><option value="sold">Sold</option>
        </Select>
      </div>
      <Button variant="ghost" size="sm" onClick={clearAll}><X className="h-4 w-4" /> Clear filters</Button>
    </div>
  )

  return (
    <div className="container-paw py-10">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">{title ?? 'Shop all animals'}</h1>
        <p className="mt-1 text-ink/60">
          {sub ?? 'Every listing is an individually documented companion.'}
          {isDemo && <Badge tone="outline" className="ml-2 align-middle normal-case">Demo catalogue</Badge>}
        </p>
      </div>
      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block"><div className="sticky top-32 rounded-2xl border border-ink/10 bg-white p-5">{filters}</div></aside>
        <div>
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="text-sm text-ink/60">{results.length} result{results.length === 1 ? '' : 's'}{breed && allBreeds.find(b => b.slug === breed) && <> · <Badge tone="outline">{allBreeds.find(b => b.slug === breed)!.name}</Badge></>}</p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setShowFilters(true)}><SlidersHorizontal className="h-4 w-4" /> Filters</Button>
              <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="w-40">
                <option value="newest">Newest</option><option value="price-asc">Price: low → high</option><option value="price-desc">Price: high → low</option><option value="age">Youngest</option>
              </Select>
            </div>
          </div>
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-ink/10 bg-white p-16 text-ink/55">
              <Loader2 className="h-5 w-5 animate-spin" /> Loading animals…
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700">
              Couldn't load the catalogue. Please try again later.
            </div>
          ) : results.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-ink/20 bg-white p-16 text-center">
              <p className="font-display text-xl">No animals match those filters</p>
              <p className="mt-1 text-sm text-ink/55">Try widening your search.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
              {results.map((a) => <AnimalCard key={a.id} animal={a} />)}
            </div>
          )}
        </div>
      </div>

      {showFilters && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setShowFilters(false)} />
          <div className="absolute right-0 top-0 h-full w-80 max-w-[85%] overflow-y-auto bg-cream p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold">Filters</h3>
              <button onClick={() => setShowFilters(false)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            {filters}
          </div>
        </div>
      )}
    </div>
  )
}

export default function Shop() { return <Catalogue /> }
export function Dogs() {
  return <Catalogue fixedCategory="dog" title="Dogs & puppies" sub="Wonderful dogs, each individually documented." />
}
export function Cats() {
  return <Catalogue fixedCategory="cat" title="Cats & kittens" sub="Charming cats, each individually documented." />
}
