import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { listAdminAnimals } from '@/services/admin'
import { supabase } from '@/lib/supabase'
import { IMAGE_INVENTORY } from '@/data/imageInventory'
import { Input } from '@/components/ui'
import { PageTitle, Card, Loading, ErrorBox } from './shared'

interface UploadedImg {
  id: string; url: string; storagePath: string | null; originalName: string | null
  createdAt: string
  animals: { name: string | null; animalCode: string | null; breedSlug: string | null; animalType: string | null } | null
}

/** Uploaded catalogue photos (Supabase Storage) joined to their animal. */
async function listUploadedImages(): Promise<UploadedImg[]> {
  if (!supabase) return []
  const { data } = await supabase
    .from('animal_images')
    .select('id,url,"storagePath","originalName","createdAt",animals(name,"animalCode","breedSlug","animalType")')
    .eq('source', 'supabase-storage')
    .order('createdAt', { ascending: false })
    .limit(300)
  return (data ?? []) as unknown as UploadedImg[]
}

export default function MediaAdmin() {
  const animals = useQuery({ queryKey: ['media-animals'], queryFn: () => listAdminAnimals() })
  const uploads = useQuery({ queryKey: ['media-uploads'], queryFn: listUploadedImages })
  const [q, setQ] = useState('')
  const [type, setType] = useState<'all' | 'dog' | 'cat'>('all')

  const needle = q.trim().toLowerCase().replace(/\s+/g, '-')
  const uploadsFiltered = (uploads.data ?? []).filter((u) =>
    (type === 'all' || u.animals?.animalType === type) &&
    (!needle ||
      u.originalName?.toLowerCase().includes(needle) ||
      u.storagePath?.toLowerCase().includes(needle) ||
      u.animals?.name?.toLowerCase().includes(needle) ||
      u.animals?.breedSlug?.toLowerCase().includes(needle) ||
      u.animals?.animalCode?.toLowerCase().includes(needle)))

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

  const rawNeedle = q.trim().toLowerCase()
  const items = IMAGE_INVENTORY.filter((i) =>
    (type === 'all' || i.animalType === type) &&
    (!rawNeedle || i.filename.toLowerCase().includes(rawNeedle) || i.breedName.toLowerCase().includes(rawNeedle)))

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
        <h2 className="mb-3 font-semibold">Uploaded photos (Supabase Storage)</h2>
        {uploads.isLoading ? <Loading /> : uploads.error ? <ErrorBox>{(uploads.error as Error).message}</ErrorBox> : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {uploadsFiltered.map((u) => (
              <figure key={u.id} className="overflow-hidden rounded-xl border border-ink/10">
                <img src={u.url} alt={u.originalName ?? ''} className="aspect-square w-full object-cover" loading="lazy" />
                <figcaption className="p-2">
                  <p className="truncate text-xs font-medium">{u.originalName ?? u.storagePath?.split('/').pop() ?? u.id}</p>
                  <p className="truncate text-[11px] text-ink/50">{u.animals?.breedSlug ?? 'unclassified'} · {u.animals?.name ?? 'unassigned'}</p>
                  {u.storagePath && <p className="mt-1 truncate text-[10px] text-ink/40" title={u.storagePath}>{u.storagePath}</p>}
                </figcaption>
              </figure>
            ))}
            {!uploadsFiltered.length && <p className="col-span-full py-6 text-center text-sm text-ink/50">No uploaded photos match — uploads happen in Animals → edit → Images.</p>}
          </div>
        )}
      </Card>

      <Card className="mt-5">
        <h2 className="mb-3 font-semibold">Bundled library (public/images/)</h2>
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
