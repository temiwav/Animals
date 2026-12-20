import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Plus, Pencil, Trash2, Star } from 'lucide-react'
import { where } from 'firebase/firestore'
import { listAdminAnimals, saveAnimal, deleteAnimal, listAdminBreeds } from '@/services/admin'
import { formatPrice } from '@/lib/format'
import { Button, Input, Select, Badge } from '@/components/ui'
import { PageTitle, Table, Th, Td, Loading, ErrorBox, Empty, ConfirmDialog, Notice, useSearch } from './shared'

const STATUS_TONE: Record<string, 'green' | 'orange' | 'red' | 'neutral' | 'outline'> = {
  available: 'green', reserved: 'orange', sold: 'neutral', unavailable: 'red',
}

export default function AnimalsAdmin() {
  const qc = useQueryClient()
  const [type, setType] = useState('')
  const [breed, setBreed] = useState('')
  const [status, setStatus] = useState('')
  const [confirm, setConfirm] = useState<{ id: string; name: string; status?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const filters = [
    ...(type ? [where('categorySlug', '==', type)] : []),
    ...(breed ? [where('breedId', '==', breed)] : []),
    ...(status ? [where('status', '==', status)] : []),
  ]
  const { data: animals, isLoading, isError, error } = useQuery({
    queryKey: ['admin-animals', type, breed, status],
    queryFn: () => listAdminAnimals(filters),
  })
  const { data: breeds } = useQuery({ queryKey: ['admin-breeds'], queryFn: listAdminBreeds })
  const { q, setQ, filtered } = useSearch(animals, (a, s) =>
    [a.name, a.animalCode, a.breedName, a.id].some((v) => String(v ?? '').toLowerCase().includes(s)))

  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-animals'] })

  const toggle = async (id: string, field: 'published' | 'featured', value: boolean) => {
    try { await saveAnimal(id, { [field]: value }); refresh() }
    catch { setErr('Update failed — insufficient permissions?') }
  }

  const doDelete = async () => {
    if (!confirm) return
    setBusy(true); setErr(null)
    try {
      await deleteAnimal(confirm.id)
      setNotice(`${confirm.name} deleted.`); setConfirm(null); refresh()
    } catch {
      setErr('Delete failed — animal may be referenced by orders, or permissions are insufficient.')
    } finally { setBusy(false) }
  }

  return (
    <div>
      <PageTitle title="Animals" sub="Individual inventory — each listing is one animal." action={
        <Link to="/admin/animals/new"><Button size="sm"><Plus className="h-4 w-4" /> Add animal</Button></Link>} />
      <Notice msg={notice} />
      {err && <ErrorBox>{err}</ErrorBox>}

      <div className="mb-4 flex flex-wrap gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name / code / breed" className="w-56" />
        <Select value={type} onChange={(e) => setType(e.target.value)} className="w-32">
          <option value="">All types</option><option value="dogs">Dogs</option><option value="cats">Cats</option>
        </Select>
        <Select value={breed} onChange={(e) => setBreed(e.target.value)} className="w-44">
          <option value="">All breeds</option>
          {breeds?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-36">
          <option value="">All statuses</option>
          {['available', 'reserved', 'sold', 'unavailable'].map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
      </div>

      {isLoading ? <Loading /> : isError ? <ErrorBox>{(error as Error)?.message}</ErrorBox>
        : filtered.length === 0 ? <Empty>No animals match.</Empty> : (
          <Table>
            <thead><tr><Th>Animal</Th><Th>Type / breed</Th><Th>Price</Th><Th>Status</Th><Th>Flags</Th><Th /></tr></thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id}>
                  <Td>
                    <Link to={`/admin/animals/${a.id}`} className="font-medium text-green hover:underline">{a.name}</Link>
                    <p className="text-xs text-ink/45">{a.animalCode ?? a.id}{a.isDemo ? ' · DEMO' : ''}</p>
                  </Td>
                  <Td className="capitalize">{a.categorySlug === 'cats' ? 'cat' : 'dog'} · {a.breedName ?? a.breedId ?? '—'}</Td>
                  <Td>{a.priceCents != null ? formatPrice(a.priceCents / 100) : '—'}{a.discountCents ? <span className="ml-1 text-xs text-orange-600">−{formatPrice(a.discountCents / 100)}</span> : null}</Td>
                  <Td><Badge tone={STATUS_TONE[a.status] ?? 'outline'}>{a.status}</Badge></Td>
                  <Td>
                    <div className="flex items-center gap-2 text-xs">
                      <button onClick={() => toggle(a.id, 'published', !a.published)}
                        className={a.published ? 'text-green' : 'text-ink/40'}>{a.published ? 'Published' : 'Draft'}</button>
                      <button onClick={() => toggle(a.id, 'featured', !a.featured)} title="Toggle featured">
                        <Star className={`h-4 w-4 ${a.featured ? 'fill-orange-500 text-orange-500' : 'text-ink/30'}`} /></button>
                    </div>
                  </Td>
                  <Td>
                    <div className="flex gap-1.5">
                      <Link to={`/admin/animals/${a.id}`}><Button variant="outline" size="sm"><Pencil className="h-3.5 w-3.5" /></Button></Link>
                      <Button variant="outline" size="sm" onClick={() => setConfirm({ id: a.id, name: a.name ?? a.id, status: a.status })}
                        disabled={a.status === 'sold'} title={a.status === 'sold' ? 'Sold animals cannot be deleted' : 'Delete'}>
                        <Trash2 className="h-3.5 w-3.5 text-red-600" /></Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}

      <ConfirmDialog open={!!confirm} danger busy={busy}
        title={`Delete ${confirm?.name}?`}
        body="This permanently removes the listing and its image metadata. This cannot be undone. Sold or order-referenced animals cannot be deleted."
        confirmLabel="Delete" onConfirm={doDelete} onCancel={() => setConfirm(null)} />
    </div>
  )
}
