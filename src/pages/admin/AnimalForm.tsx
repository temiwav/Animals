import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Plus, Star, Trash2, ImageIcon, ArrowUp, ArrowDown, Upload, Sparkles } from 'lucide-react'
import { getAnimal, saveAnimal, createAnimal, listAdminBreeds, listAnimalImages, saveAnimalImage, deleteAnimalImage } from '@/services/admin'
import { generateAnimalListing, type AiListingDraft } from '@/services/ai'
import { uploadAnimalImage, removeStoredAnimalImage, validateImageFile, inventoryFor } from '@/services/images'
import { Button, Field, Input, Select } from '@/components/ui'
import { cn } from '@/lib/utils'
import { PageTitle, Card, Loading, ErrorBox, Notice } from './shared'

interface Form {
  name: string; animalType: 'dog' | 'cat'; breedId: string; animalCode: string
  ageMonths: string; dateOfBirth: string; gender: string; colour: string
  weightKg: string; sizeClass: string; characteristics: string
  price: string; discountPrice: string; status: string; published: boolean; featured: boolean
  description: string; temperament: string; careRequirements: string; specialNeeds: string
  source: string; acquisitionDate: string; adminNotes: string
  vaccinated: boolean; dewormed: boolean; healthExamined: boolean; microchipped: boolean
}
const EMPTY: Form = {
  name: '', animalType: 'dog', breedId: '', animalCode: '',
  ageMonths: '', dateOfBirth: '', gender: 'male', colour: '', weightKg: '', sizeClass: 'medium',
  characteristics: '', price: '', discountPrice: '', status: 'available', published: false, featured: false,
  description: '', temperament: '', careRequirements: '', specialNeeds: '',
  source: '', acquisitionDate: '', adminNotes: '',
  vaccinated: false, dewormed: false, healthExamined: false, microchipped: false,
}

const fromDoc = (d: Record<string, unknown>): Form => ({
  ...EMPTY,
  name: String(d.name ?? ''), animalType: (d.categorySlug === 'cats' || d.animalType === 'cat' ? 'cat' : 'dog'),
  breedId: String(d.breedId ?? ''), animalCode: String(d.animalCode ?? ''),
  ageMonths: d.ageMonths != null ? String(d.ageMonths) : '',
  dateOfBirth: typeof d.dateOfBirth === 'string' ? d.dateOfBirth : '',
  gender: String(d.gender ?? 'male'), colour: String(d.colour ?? ''),
  weightKg: d.weightKg != null ? String(d.weightKg) : '',
  sizeClass: String(d.size ?? d.sizeClass ?? 'medium'),
  characteristics: String(d.characteristics ?? ''),
  // originalPriceCents holds the was-price when discounted; the Price field
  // always shows the undiscounted base so the Discount field keeps its meaning.
  price: (d.originalPriceCents ?? d.priceCents) != null ? String(Number(d.originalPriceCents ?? d.priceCents) / 100) : '',
  discountPrice: d.originalPriceCents ? String(Number(d.priceCents) / 100) : '',
  status: String(d.status ?? 'available'),
  published: d.published === true, featured: d.featured === true,
  description: String(d.description ?? ''), temperament: String(d.temperament ?? ''),
  careRequirements: String(d.careRequirements ?? ''), specialNeeds: String(d.specialNeeds ?? ''),
  source: String(d.source ?? ''), acquisitionDate: String(d.acquisitionDate ?? ''),
  adminNotes: String(d.internalNotes ?? d.adminNotes ?? ''),
  vaccinated: d.vaccinated === true, dewormed: d.dewormed === true,
  healthExamined: d.healthExamined === true, microchipped: d.microchipped === true,
})

export default function AnimalForm() {
  const { id } = useParams()
  const isNew = !id
  const nav = useNavigate()
  const qc = useQueryClient()
  const [form, setForm] = useState<Form>(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiErr, setAiErr] = useState<string | null>(null)
  const [aiDraft, setAiDraft] = useState<AiListingDraft | null>(null)

  const { data: breeds } = useQuery({ queryKey: ['admin-breeds'], queryFn: listAdminBreeds })
  const { data: existing, isLoading } = useQuery({
    queryKey: ['admin-animal', id], queryFn: () => getAnimal(id!), enabled: !!id,
  })
  useEffect(() => { if (existing?.id) setForm(fromDoc(existing)) }, [existing])

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value }))

  const validate = (): boolean => {
    const e: Record<string, string> = {}
    if (!form.name.trim()) e.name = 'Name required'
    if (!form.breedId) e.breedId = 'Breed required'
    if (!form.animalCode.trim()) e.animalCode = 'Listing number required'
    const price = Number(form.price)
    if (!form.price || !Number.isFinite(price) || price <= 0) e.price = 'Valid price required'
    if (form.discountPrice && (!Number.isFinite(Number(form.discountPrice)) || Number(form.discountPrice) >= price)) {
      e.discountPrice = 'Must be lower than price'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!validate()) return
    setSaving(true); setErr(null)
    try {
      const breedDoc = breeds?.find((b) => b.id === form.breedId)
      const data: Record<string, unknown> = {
        name: form.name.trim(), categorySlug: form.animalType === 'cat' ? 'cats' : 'dogs',
        categoryId: form.animalType === 'cat' ? 'cats' : 'dogs',
        breedId: form.breedId, breedSlug: breedDoc?.slug ?? null, breedName: breedDoc?.name ?? null,
        animalCode: form.animalCode.trim().toUpperCase(),
        gender: form.gender, colour: form.colour.trim() || null, size: form.sizeClass,
        characteristics: form.characteristics.trim() || null,
        // Schema: priceCents = selling price, originalPriceCents = crossed-out
        // was-price (Offers page shows rows where original > price).
        priceCents: Math.round(Number(form.discountPrice || form.price) * 100), currency: 'USD',
        originalPriceCents: form.discountPrice ? Math.round(Number(form.price) * 100) : null,
        status: form.status, published: form.published, featured: form.featured,
        description: form.description.trim(), temperament: form.temperament.trim() || null,
        careRequirements: form.careRequirements.trim() || null, specialNeeds: form.specialNeeds.trim() || null,
        source: form.source.trim() || null, acquisitionDate: form.acquisitionDate || null,
        internalNotes: form.adminNotes.trim() || null,
        vaccinated: form.vaccinated, dewormed: form.dewormed,
        healthExamined: form.healthExamined, microchipped: form.microchipped,
        medicalVerificationStatus: 'pending', // staff must verify — never auto-verified
      }
      if (form.ageMonths) data.ageMonths = Number(form.ageMonths)
      if (form.weightKg) data.weightKg = Number(form.weightKg)
      if (form.dateOfBirth) data.dateOfBirth = form.dateOfBirth
      if (isNew) { data.listedAt = new Date().toISOString().slice(0, 10); data.isDemo = false }
      const animalId = isNew ? await createAnimal(data) : (await saveAnimal(id!, data), id!)
      qc.invalidateQueries({ queryKey: ['admin-animals'] })
      setNotice(isNew ? 'Animal created.' : 'Animal saved.')
      if (isNew) nav(`/admin/animals/${animalId}`, { replace: true })
    } catch (e) {
      setErr((e as Error).message?.includes('permission') ? 'Permission denied — this section requires the superAdmin role.' : `Save failed: ${(e as Error).message}`)
    } finally { setSaving(false) }
  }

  const generateDraft = async (force = false) => {
    const breedDoc = breeds?.find((b) => b.id === form.breedId)
    setAiBusy(true); setAiErr(null); setAiDraft(null)
    try {
      const health = [form.vaccinated && 'vaccinated', form.dewormed && 'dewormed',
        form.healthExamined && 'vet examined', form.microchipped && 'microchipped'].filter(Boolean).join(', ')
      const { draft, cached } = await generateAnimalListing({
        species: form.animalType, breedName: breedDoc?.name ?? '', name: form.name || '(unnamed)',
        gender: form.gender, ageOrDob: form.dateOfBirth || (form.ageMonths ? `${form.ageMonths} months` : ''),
        colour: form.colour, weightKg: form.weightKg, healthNotes: health, extraNotes: form.characteristics,
        ...(force ? { force: true } : {}),
      })
      setAiDraft(draft)
      if (cached) setNotice('Reused your saved AI draft for these details — no tokens consumed.')
    } catch (e) {
      setAiErr((e as Error).message)
    } finally { setAiBusy(false) }
  }

  const applyDraft = (d: AiListingDraft) => {
    setForm((f) => ({
      ...f,
      description: d.description || d.introduction || f.description,
      characteristics: d.physicalCharacteristics || f.characteristics,
      temperament: d.temperament || f.temperament,
      careRequirements: [d.careGuide, d.groomingGuide, d.feedingConsiderations, d.exerciseRequirements, d.trainingRecommendations, d.puppyKittenCare]
        .filter(Boolean).join('\n\n') || f.careRequirements,
      specialNeeds: d.healthConsiderations || f.specialNeeds,
    }))
    setAiDraft(null)
    setNotice('AI draft applied — review every field before saving. Nothing was published.')
  }

  if (id && isLoading) return <Loading />

  const breedOptions = (breeds ?? []).filter((b) => (b.categorySlug ?? b.categoryId) === (form.animalType === 'cat' ? 'cats' : 'dogs'))

  return (
    <div>
      <PageTitle title={isNew ? 'Add animal' : `Edit ${form.name || 'animal'}`}
        sub={isNew ? 'Create a new individual listing.' : `Listing ${form.animalCode || id}`} />
      <Notice msg={notice} />
      {err && <ErrorBox>{err}</ErrorBox>}

      <form onSubmit={save} className="space-y-6">
        <Card>
          <h2 className="mb-4 font-semibold">Identification</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Name" error={errors.name}><Input value={form.name} onChange={set('name')} /></Field>
            <Field label="Listing number" error={errors.animalCode}><Input value={form.animalCode} onChange={set('animalCode')} placeholder="PM-D-0012" /></Field>
            <Field label="Type">
              <Select value={form.animalType} onChange={set('animalType')}><option value="dog">Dog</option><option value="cat">Cat</option></Select>
            </Field>
            <Field label="Breed" error={errors.breedId}>
              <Select value={form.breedId} onChange={set('breedId')}>
                <option value="">Select breed</option>
                {breedOptions.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            </Field>
          </div>
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">AI listing assistant</h2>
              <p className="text-xs text-ink/55">Generates a draft from the details above. AI never invents medical facts — review everything before saving.</p>
            </div>
            <Button type="button" variant="outline" disabled={aiBusy || !form.breedId} onClick={() => generateDraft()}>
              {aiBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
              Generate draft
            </Button>
          </div>
          {aiErr && <ErrorBox>{aiErr}</ErrorBox>}
          {aiDraft && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
              <p className="mb-2 font-semibold text-amber-900">Draft preview — not saved yet{aiDraft.model ? ` · ${aiDraft.model}` : ''}</p>
              <div className="max-h-64 space-y-2 overflow-y-auto whitespace-pre-wrap text-amber-950">
                {aiDraft.title && <p><b>Title:</b> {aiDraft.title}</p>}
                {(aiDraft.description || aiDraft.introduction) && <p><b>Description:</b> {aiDraft.description ?? aiDraft.introduction}</p>}
                {aiDraft.temperament && <p><b>Temperament:</b> {aiDraft.temperament}</p>}
                {aiDraft.healthConsiderations && <p><b>Health notes:</b> {aiDraft.healthConsiderations}</p>}
                {(aiDraft.faqs?.length ?? 0) > 0 && <p><b>FAQs:</b> {aiDraft.faqs!.length} generated</p>}
                {aiDraft.seoTitle && <p><b>SEO title:</b> {aiDraft.seoTitle}</p>}
              </div>
              <div className="mt-3 flex gap-2">
                <Button type="button" onClick={() => applyDraft(aiDraft)}>Apply to form</Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => generateDraft(true)} disabled={aiBusy}>Generate fresh</Button>
                <Button type="button" variant="outline" onClick={() => setAiDraft(null)}>Discard</Button>
              </div>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 font-semibold">Physical</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Age (months)"><Input type="number" min="0" value={form.ageMonths} onChange={set('ageMonths')} /></Field>
            <Field label="Date of birth"><Input type="date" value={form.dateOfBirth} onChange={set('dateOfBirth')} /></Field>
            <Field label="Gender"><Select value={form.gender} onChange={set('gender')}><option value="male">Male</option><option value="female">Female</option></Select></Field>
            <Field label="Colour"><Input value={form.colour} onChange={set('colour')} /></Field>
            <Field label="Weight (kg)"><Input type="number" step="0.1" min="0" value={form.weightKg} onChange={set('weightKg')} /></Field>
            <Field label="Size"><Select value={form.sizeClass} onChange={set('sizeClass')}>
              {['small', 'medium', 'large', 'giant'].map((s) => <option key={s} value={s}>{s}</option>)}</Select></Field>
            <div className="sm:col-span-3"><Field label="Distinguishing characteristics"><Input value={form.characteristics} onChange={set('characteristics')} /></Field></div>
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 font-semibold">Commercial</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Price (USD)" error={errors.price}><Input type="number" step="0.01" min="0" value={form.price} onChange={set('price')} /></Field>
            <Field label="Discount price (USD)" error={errors.discountPrice}><Input type="number" step="0.01" min="0" value={form.discountPrice} onChange={set('discountPrice')} /></Field>
            <Field label="Availability"><Select value={form.status} onChange={set('status')}>
              {['draft', 'available', 'reserved', 'sold', 'unavailable', 'archived'].map((s) => <option key={s} value={s}>{s}</option>)}</Select></Field>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-6 text-sm">
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" checked={form.published} onChange={set('published')} /> Published — visible on the storefront
            </label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.featured} onChange={set('featured')} /> Featured</label>
          </div>
          {!form.published && (
            <p className="mt-2 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-800">
              This listing is unpublished — customers will not see it on /dogs, /cats or its detail page until Published is ticked and saved.
            </p>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 font-semibold">Description & care</h2>
          <div className="grid gap-4">
            <Field label="Description"><textarea className="input-field" rows={3} value={form.description} onChange={set('description')} /></Field>
            <Field label="Personality / temperament"><Input value={form.temperament} onChange={set('temperament')} /></Field>
            <Field label="Care & feeding requirements"><Input value={form.careRequirements} onChange={set('careRequirements')} /></Field>
            <Field label="Special needs"><Input value={form.specialNeeds} onChange={set('specialNeeds')} /></Field>
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 font-semibold">Origin & internal notes</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Breeder / source"><Input value={form.source} onChange={set('source')} /></Field>
            <Field label="Acquisition date"><Input type="date" value={form.acquisitionDate} onChange={set('acquisitionDate')} /></Field>
            <div className="sm:col-span-2"><Field label="Admin notes (never shown to customers)"><textarea className="input-field" rows={2} value={form.adminNotes} onChange={set('adminNotes')} /></Field></div>
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 font-semibold">Health flags</h2>
          <p className="mb-3 text-xs text-ink/50">Flags are informational only — medical verification happens in Medical Records by an authorised veterinarian.</p>
          <div className="flex flex-wrap gap-5 text-sm">
            {(['vaccinated', 'dewormed', 'healthExamined', 'microchipped'] as const).map((k) => (
              <label key={k} className="flex items-center gap-2 capitalize">
                <input type="checkbox" checked={form[k]} onChange={set(k)} /> {k.replace(/([A-Z])/g, ' $1')}
              </label>
            ))}
          </div>
        </Card>

        <div className="flex gap-3">
          <Button type="submit" disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {isNew ? 'Create animal' : 'Save changes'}</Button>
          <Link to="/admin/animals"><Button variant="outline" type="button">Back</Button></Link>
        </div>
      </form>

      {!isNew && <ImageManager animalId={id!} animalType={form.animalType} breedId={form.breedId} breeds={breeds ?? []} animalCode={form.animalCode || id!} animalName={form.name} />}
    </div>
  )
}

// ---------------------------------------------------------- image manager
interface ImgDoc { id: string; url: string; caption?: string; alt?: string; primary?: boolean; sortOrder?: number; source?: string; storagePath?: string | null; originalName?: string | null }

function ImageManager({ animalId, animalType, breedId, breeds, animalName }: { animalId: string; animalType: string; breedId: string; breeds: { id: string; slug?: string }[]; animalCode: string; animalName?: string }) {
  const qc = useQueryClient()
  const { data: images } = useQuery({ queryKey: ['animal-images', animalId], queryFn: () => listAnimalImages(animalId) })
  const [pickOpen, setPickOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const breedSlug = breeds.find((b) => b.id === breedId)?.slug
  const inventory = inventoryFor(animalType, breedSlug)
  const used = new Set((images ?? []).map((i: ImgDoc) => i.url))
  const sorted = [...(images ?? [])].sort((a: ImgDoc, b: ImgDoc) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)) as ImgDoc[]

  const refresh = () => qc.invalidateQueries({ queryKey: ['animal-images', animalId] })
  const imgId = () => 'img-' + crypto.randomUUID().slice(0, 8)

  const associate = async (url: string, meta: Record<string, unknown> = {}) => {
    await saveAnimalImage(animalId, imgId(), { url, sortOrder: sorted.length, primary: sorted.length === 0, source: 'library', ...meta })
    refresh()
  }

  const onFiles = async (files?: FileList | null) => {
    if (!files?.length) return
    setBusy(true); setErr(null)
    let sort = sorted.length
    try {
      for (const f of Array.from(files)) {
        const v = validateImageFile(f)
        if (v) { setErr(`${f.name}: ${v}`); continue }
        const up = await uploadAnimalImage(f, { animalType, breedSlug, animalName })
        await saveAnimalImage(animalId, imgId(), {
          url: up.url, storagePath: up.storagePath, originalName: up.originalName,
          contentType: up.contentType, sizeBytes: up.sizeBytes,
          sortOrder: sort++, primary: sorted.length === 0 && sort === 1,
          source: 'supabase-storage', alt: animalName ?? '',
        })
      }
      refresh()
    } catch (e) { setErr((e as Error).message) } finally { setBusy(false); if (fileRef.current) fileRef.current.value = '' }
  }

  const remove = async (img: ImgDoc) => {
    if (!confirm(`Remove ${img.originalName ?? 'this image'}?${img.storagePath ? ' The file will be deleted from storage.' : ''}`)) return
    await deleteAnimalImage(animalId, img.id)
    if (img.storagePath) await removeStoredAnimalImage(img.storagePath)
    refresh()
  }

  const move = async (img: ImgDoc, dir: -1 | 1) => {
    const idx = sorted.findIndex((i) => i.id === img.id)
    const swap = sorted[idx + dir]
    if (!swap) return
    await saveAnimalImage(animalId, img.id, { sortOrder: swap.sortOrder ?? idx + dir })
    await saveAnimalImage(animalId, swap.id, { sortOrder: img.sortOrder ?? idx })
    refresh()
  }

  const setPrimary = async (img: ImgDoc) => {
    for (const i of sorted) if ((i.primary === true) !== (i.id === img.id)) await saveAnimalImage(animalId, i.id, { primary: i.id === img.id })
    refresh()
  }

  return (
    <Card className="mt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Images ({sorted.length})</h2>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setPickOpen(!pickOpen)}><ImageIcon className="h-4 w-4" /> Library</Button>
          <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()} disabled={busy}
            title="Upload to Supabase Storage (animal-images/{species}/{breed}/{name})">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload
          </Button>
          <input ref={fileRef} type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => onFiles(e.target.files)} />
        </div>
      </div>
      {err && <ErrorBox>{err}</ErrorBox>}

      {pickOpen && (
        <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl border border-ink/10 bg-beige/40 p-3 sm:grid-cols-6">
          {inventory.map((i) => (
            <button key={i.id} type="button" disabled={used.has(i.path)} onClick={() => associate(i.path, { alt: i.alt, attribution: i.attribution, licence: i.licence })}
              className={cn('group relative overflow-hidden rounded-lg border', used.has(i.path) ? 'opacity-40' : 'hover:border-green')}>
              <img src={i.path} alt={i.alt} className="aspect-square w-full object-cover" loading="lazy" />
              <span className="absolute inset-x-0 bottom-0 bg-ink/60 px-1 py-0.5 text-[10px] text-white">{i.breedName}</span>
              {!used.has(i.path) && <Plus className="absolute right-1 top-1 h-4 w-4 rounded-full bg-green p-0.5 text-white opacity-0 group-hover:opacity-100" />}
            </button>
          ))}
          {inventory.length === 0 && <p className="col-span-full py-4 text-center text-xs text-ink/50">No library images for this breed — try another type or upload.</p>}
        </div>
      )}

      {sorted.length === 0 ? <p className="text-sm text-ink/55">No images yet — add from the library or upload.</p> : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {sorted.map((img) => (
            <div key={img.id} className="group relative overflow-hidden rounded-xl border border-ink/10">
              <img src={img.url} alt={img.alt ?? ''} className="aspect-square w-full object-cover" loading="lazy" />
              {img.primary && <span className="absolute left-1.5 top-1.5 rounded-full bg-green px-2 py-0.5 text-[10px] font-bold text-white">PRIMARY</span>}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-ink/60 px-1.5 py-1 opacity-0 transition group-hover:opacity-100">
                <button type="button" onClick={() => setPrimary(img)} title="Set primary"><Star className="h-4 w-4 text-white" /></button>
                <button type="button" onClick={() => move(img, -1)}><ArrowUp className="h-4 w-4 text-white" /></button>
                <button type="button" onClick={() => move(img, 1)}><ArrowDown className="h-4 w-4 text-white" /></button>
                <button type="button" onClick={() => { const c = prompt('Caption', img.caption ?? ''); if (c != null) saveAnimalImage(animalId, img.id, { caption: c }).then(refresh) }} className="text-[10px] text-white">cap</button>
                <button type="button" onClick={() => remove(img)}><Trash2 className="h-4 w-4 text-red-300" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}
