import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { listAdminAnimals } from '@/services/admin'
import { IMAGE_INVENTORY } from '@/data/imageInventory'
import { Input } from '@/components/ui'
import { PageTitle, Card, Loading, ErrorBox } from './shared'

export default function MediaAdmin() {
  const animals = useQuery({ queryKey: ['media-animals'], queryFn: () => listAdminAnimals() })
  const [q, setQ] = useState('')
  const [type, setType] = useState<'all' | 'dog' | 'cat'>('all')

  const used = useMemo(() => {
    const m = new Map<string, string[]>()
    for (const a of animals.data ?? []) {
      const img = (a as any).primaryImage
      if (img) m.set(img, [...(m.get(img) ?? []), (a as any).animalCode ?? (a as any).id])
    }
    return m
  }, [animals.data])

  if (animals.isLoading) return <Loading />
  if (animals.error) return <ErrorBox>{(animals.error as Error).message}</ErrorBox>

  const needle = q.trim().toLowerCase()
  const items = IMAGE_INVENTORY.filter((i) =>
    (type === 'all' || i.animalType === type) &&
    (!needle || i.filename.toLowerCase().includes(needle) || i.breedName.toLowerCase().includes(needle)))

  return (
    <div>
      <PageTitle title="Media Library" sub={`${IMAGE_INVENTORY.length} bundled licensed images (public/images/) — associate via the animal editor image picker.`} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input placeholder="Search filename or breed…" value={q} onChange={(e) => setQ(e.target.value)} className="w-64" />
        <div className="flex gap-1">
          {(['all', 'dog', 'cat'] as const).map((t) => (
            <button key={t} onClick={() => setType(t)}
              className={`rounded-full px-3 py-1 text-sm ${type === t ? 'bg-green text-white' : 'bg-beige text-ink/70'}`}>
              {t === 'all' ? 'All' : `${t[0].toUpperCase()}${t.slice(1)}s`}
            </button>
          ))}
        </div>
      </div>
      <Card>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((i) => {
            const linked = used.get(i.path) ?? []
            return (
              <figure key={i.id} className="overflow-hidden rounded-xl border border-ink/10">
                <img src={i.path} alt={i.alt} className="aspect-square w-full object-cover" loading="lazy" />
                <figcaption className="p-2">
                  <p className="truncate text-xs font-medium">{i.filename}</p>
                  <p className="truncate text-[11px] text-ink/50">{i.breedName}</p>
                  <p className={`mt-1 text-[11px] ${linked.length ? 'text-green' : 'text-ink/40'}`}>
                    {linked.length ? `Used by ${linked.join(', ')}` : 'Unassigned'}
                  </p>
                </figcaption>
              </figure>
            )
          })}
          {!items.length && <p className="col-span-full py-6 text-center text-sm text-ink/50">No images match.</p>}
        </div>
      </Card>
      <p className="mt-3 text-xs text-ink/50">
        Cloudinary uploads are managed per-animal in Animals → edit → Images. Private veterinary documents live under Medical Records.
      </p>
    </div>
  )
}
