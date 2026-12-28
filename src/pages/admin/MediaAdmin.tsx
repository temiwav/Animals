import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { listAdminAnimals, saveAnimalImage } from '@/services/admin'
import { supabase } from '@/lib/supabase'
import { IMAGE_INVENTORY } from '@/data/imageInventory'
import { Input, Button } from '@/components/ui'
import { Loader2 } from 'lucide-react'
import { PageTitle, Card, Loading, ErrorBox, Notice } from './shared'

interface AnimalRef {
  id: string; name: string | null; animalCode: string | null
  breedSlug: string | null; categorySlug: string | null; primaryImage: string | null
}

interface ImgRow {
  id: string; url: string; source: string | null; storagePath: string | null
  originalName: string | null; primary: boolean | null; createdAt: string
  animals: { name: string | null; animalCode: string | null; breedSlug: string | null; categorySlug: string | null } | null
}

/** Every animal_images row joined to its animal — drives both the uploaded
 *  grid and the bundled-image assignment map. */
async function listImageRows(): Promise<ImgRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('animal_images')
    .select('id,url,source,"storagePath","originalName","primary","createdAt",animals(name,"animalCode","breedSlug","categorySlug")')
    .order('createdAt', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as ImgRow[]
}

const speciesOf = (a: { categorySlug?: string | null; animalType?: string | null }) =>
  (a.categorySlug === 'cats' || a.animalType === 'cat' ? 'cat' : 'dog')

function AssignPicker({ img, candidates, usedPaths, onDone }: {
  img: { path: string; breedSlug: string; animalType: 'dog' | 'cat'; alt: string }
  candidates: AnimalRef[]
  usedPaths: Set<string>
  onDone: (msg: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const [e, setE] = useState<string | null>(null)
  // Same species only — a dog photo can never be attached to a cat record.
  // Same-breed animals rank first.
  const sameSpecies = candidates.filter((c) => speciesOf(c) === img.animalType)
  const breedMatches = sameSpecies.filter((c) => c.breedSlug === img.breedSlug)
  const ranked = [...breedMatches, ...sameSpecies.filter((c) => c.breedSlug !== img.breedSlug)]
  const assign = async (a: AnimalRef) => {
    if (usedPaths.has(img.path) && !confirm(`${a.name ?? a.animalCode} already has images — still attach this photo?`)) return
    setBusy(true); setE(null)
    try {
      await saveAnimalImage(a.id, 'img-' + crypto.randomUUID().slice(0, 8), {
        url: img.path, source: 'library', alt: img.alt,
        sortOrder: 50, primary: !a.primaryImage,
      })
      onDone(`Assigned to ${a.name ?? a.animalCode ?? a.id}${a.primaryImage ? '' : ' (set as primary)'}.`)
    } catch (err) { setE((err as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="mt-1 space-y-1">
      <select disabled={busy} defaultValue="" onChange={(ev) => { const a = ranked.find((x) => x.id === ev.target.value); if (a) void assign(a) }}
        className="w-full rounded-lg border border-ink/15 px-1.5 py-1 text-[11px]">
        <option value="" disabled>Assign to animal…</option>
        {breedMatches.length > 0 && <optgroup label="Same breed">
          {breedMatches.map((a) => <option key={a.id} value={a.id}>{a.name ?? a.animalCode} · {a.breedSlug}</option>)}
        </optgroup>}
        <optgroup label={`Other ${img.animalType}s`}>
          {ranked.filter((a) => a.breedSlug !== img.breedSlug).slice(0, 50).map((a) =>
            <option key={a.id} value={a.id}>{a.name ?? a.animalCode} · {a.breedSlug ?? 'no breed'}</option>)}
        </optgroup>
      </select>
      {busy && <Loader2 className="h-3 w-3 animate-spin text-ink/40" />}
      {e && <p className="text-[10px] text-red-600">{e}</p>}
    </div>
  )
}

export default function MediaAdmin() {
  const qc = useQueryClient()
  const animals = useQuery({ queryKey: ['media-animals'], queryFn: () => listAdminAnimals() })
  const imageRows = useQuery({ queryKey: ['media-images'], queryFn: listImageRows })
  const [q, setQ] = useState('')
  const [type, setType] = useState<'all' | 'dog' | 'cat'>('all')
  const [notice, setNotice] = useState<string | null>(null)
  const [assigning, setAssigning] = useState<string | null>(null)

  const uploads = (imageRows.data ?? []).filter((r) => r.source === 'supabase-storage' || r.storagePath)
  const needle = q.trim().toLowerCase().replace(/\s+/g, '-')
  const uploadsFiltered = uploads.filter((u) =>
    (type === 'all' || speciesOf(u.animals ?? {}) === type) &&
    (!needle ||
      u.originalName?.toLowerCase().includes(needle) ||
      u.storagePath?.toLowerCase().includes(needle) ||
      u.animals?.name?.toLowerCase().includes(needle) ||
      u.animals?.breedSlug?.toLowerCase().includes(needle) ||
      u.animals?.animalCode?.toLowerCase().includes(needle)))

  // map: bundled image path → animals that already reference it (any row, any source)
  const used = useMemo(() => {
    const m = new Map<string, string[]>()
    for (const r of imageRows.data ?? []) {
      if (r.url?.startsWith('/images/')) {
        m.set(r.url, [...(m.get(r.url) ?? []), r.animals?.animalCode ?? r.animals?.name ?? r.id])
      }
    }
    for (const a of animals.data ?? []) {
      const p = (a as AnimalRef).primaryImage
      if (p?.startsWith('/images/')) m.set(p, [...new Set([...(m.get(p) ?? []), (a as AnimalRef).animalCode ?? a.id])])
    }
    return m
  }, [imageRows.data, animals.data])
  const usedPaths = useMemo(() => new Set(used.keys()), [used])

  if (animals.isLoading) return <Loading />
  if (animals.error) return <ErrorBox>{(animals.error as Error).message}</ErrorBox>

  const rawNeedle = q.trim().toLowerCase()
  const items = IMAGE_INVENTORY.filter((i) =>
    (type === 'all' || i.animalType === type) &&
    (!rawNeedle || i.filename.toLowerCase().includes(rawNeedle) || i.breedName.toLowerCase().includes(rawNeedle)))

  return (
    <div>
      <PageTitle title="Media Library" sub={`${IMAGE_INVENTORY.length} bundled licensed images (public/images/) · ${uploads.length} uploaded to Supabase Storage.`} />
      {notice && <Notice msg={notice} />}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input placeholder="Search name, filename, breed, animal code…" value={q} onChange={(e) => setQ(e.target.value)} className="w-64" />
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
        {imageRows.isLoading ? <Loading /> : imageRows.error ? <ErrorBox>{(imageRows.error as Error).message}</ErrorBox> : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {uploadsFiltered.map((u) => (
              <figure key={u.id} className="overflow-hidden rounded-xl border border-ink/10">
                <img src={u.url} alt={u.originalName ?? ''} className="aspect-square w-full object-cover" loading="lazy" />
                <figcaption className="p-2">
                  <p className="truncate text-xs font-medium">{u.originalName ?? u.storagePath?.split('/').pop() ?? u.id}</p>
                  <p className="truncate text-[11px] text-ink/50">{u.animals?.breedSlug ?? 'unclassified'} · {u.animals?.name ?? 'unassigned'}{u.primary ? ' · primary' : ''}</p>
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
                  {!linked.length && (assigning === i.id ? (
                    <AssignPicker img={i} candidates={(animals.data ?? []) as AnimalRef[]} usedPaths={usedPaths}
                      onDone={(m) => { setAssigning(null); setNotice(m); void qc.invalidateQueries({ queryKey: ['media-images'] }); void qc.invalidateQueries({ queryKey: ['media-animals'] }) }} />
                  ) : (
                    <Button variant="ghost" size="sm" className="mt-1 w-full text-[11px]" onClick={() => setAssigning(i.id)}>Assign to animal</Button>
                  ))}
                </figcaption>
              </figure>
            )
          })}
          {!items.length && <p className="col-span-full py-6 text-center text-sm text-ink/50">No images match.</p>}
        </div>
      </Card>
      <p className="mt-3 text-xs text-ink/50">
        Assignments write to the animal's image gallery (source: library). Uploaded photos are managed per-animal in Animals → edit → Images. Private veterinary documents live under Medical Records.
      </p>
    </div>
  )
}
