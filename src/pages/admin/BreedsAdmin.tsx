import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import { listAdminBreeds, saveBreed, deleteBreed } from '@/services/admin'
import { Button, Field, Input, Select, Badge } from '@/components/ui'
import { PageTitle, Table, Th, Td, Loading, ErrorBox, Empty, ConfirmDialog, Notice, useSearch } from './shared'

interface BreedForm { name: string; categorySlug: string; sizeClass: string; description: string; careInfo: string; imageUrl: string; active: boolean }
const EMPTY: BreedForm = { name: '', categorySlug: 'dogs', sizeClass: 'medium', description: '', careInfo: '', imageUrl: '', active: true }

export default function BreedsAdmin() {
  const qc = useQueryClient()
  const { data: breeds, isLoading, isError } = useQuery({ queryKey: ['admin-breeds-all'], queryFn: listAdminBreeds })
  const { q, setQ, filtered } = useSearch(breeds, (b, s) => String(b.name ?? '').toLowerCase().includes(s))
  const [editing, setEditing] = useState<{ id: string; f: BreedForm } | null>(null)
  const [confirm, setConfirm] = useState<{ id: string; name: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-breeds-all'] })

  const slug = (n: string) => n.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const open = (b?: Record<string, unknown> & { id: string }) => setEditing({
    id: b?.id ?? '',
    f: b ? { name: String(b.name ?? ''), categorySlug: String(b.categorySlug ?? b.categoryId ?? 'dogs'), sizeClass: String(b.sizeClass ?? 'medium'), description: String(b.description ?? ''), careInfo: String(b.care ?? b.careInfo ?? ''), imageUrl: String(b.imageUrl ?? ''), active: b.active !== false } : EMPTY,
  })

  const save = async () => {
    if (!editing) return
    if (!editing.f.name.trim()) { setErr('Breed name required'); return }
    setBusy(true); setErr(null)
    try {
      const id = editing.id || `breed-${slug(editing.f.name)}`
      await saveBreed(id, { ...editing.f, name: editing.f.name.trim(), slug: slug(editing.f.name), categoryId: editing.f.categorySlug, breedCode: slug(editing.f.name).toUpperCase() })
      setNotice('Breed saved.'); setEditing(null); refresh()
    } catch { setErr('Save failed — requires storeManager/superAdmin.') } finally { setBusy(false) }
  }

  return (
    <div>
      <PageTitle title="Breeds" sub="Used by the animal creation form — loaded live from Firestore." action={<Button size="sm" onClick={() => open()}><Plus className="h-4 w-4" /> Add breed</Button>} />
      <Notice msg={notice} />{err && <ErrorBox>{err}</ErrorBox>}
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search breeds" className="mb-4 w-64" />
      {isLoading ? <Loading /> : isError ? <ErrorBox>Could not load breeds.</ErrorBox> : filtered.length === 0 ? <Empty>No breeds.</Empty> : (
        <Table>
          <thead><tr><Th>Name</Th><Th>Type</Th><Th>Size</Th><Th>Status</Th><Th /></tr></thead>
          <tbody>{filtered.map((b) => (
            <tr key={b.id}>
              <Td className="font-medium">{b.name}{b.isDemo ? <span className="ml-1 text-xs text-ink/40">DEMO</span> : null}</Td>
              <Td className="capitalize">{b.categorySlug === 'cats' ? 'cat' : 'dog'}</Td>
              <Td>{b.sizeClass ?? '—'}</Td>
              <Td><Badge tone={b.active !== false ? 'green' : 'neutral'}>{b.active !== false ? 'active' : 'inactive'}</Badge></Td>
              <Td><div className="flex gap-1.5">
                <Button variant="outline" size="sm" onClick={() => open(b)}><Pencil className="h-3.5 w-3.5" /></Button>
                <Button variant="outline" size="sm" onClick={() => setConfirm({ id: b.id, name: b.name })}><Trash2 className="h-3.5 w-3.5 text-red-600" /></Button>
              </div></Td>
            </tr>
          ))}</tbody>
        </Table>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setEditing(null)} />
          <div className="relative w-full max-w-lg rounded-2xl bg-white p-6">
            <h3 className="font-display text-lg font-semibold">{editing.id ? 'Edit breed' : 'Add breed'}</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Name"><Input value={editing.f.name} onChange={(e) => setEditing({ ...editing, f: { ...editing.f, name: e.target.value } })} /></Field>
              <Field label="Type"><Select value={editing.f.categorySlug} onChange={(e) => setEditing({ ...editing, f: { ...editing.f, categorySlug: e.target.value } })}><option value="dogs">Dog</option><option value="cats">Cat</option></Select></Field>
              <Field label="Typical size"><Select value={editing.f.sizeClass} onChange={(e) => setEditing({ ...editing, f: { ...editing.f, sizeClass: e.target.value } })}>{['small', 'medium', 'large', 'giant'].map((s) => <option key={s} value={s}>{s}</option>)}</Select></Field>
              <Field label="Image URL"><Input value={editing.f.imageUrl} onChange={(e) => setEditing({ ...editing, f: { ...editing.f, imageUrl: e.target.value } })} placeholder="/images/…" /></Field>
              <div className="sm:col-span-2"><Field label="Description"><textarea className="input-field" rows={2} value={editing.f.description} onChange={(e) => setEditing({ ...editing, f: { ...editing.f, description: e.target.value } })} /></Field></div>
              <div className="sm:col-span-2"><Field label="Care information"><Input value={editing.f.careInfo} onChange={(e) => setEditing({ ...editing, f: { ...editing.f, careInfo: e.target.value } })} /></Field></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.f.active} onChange={(e) => setEditing({ ...editing, f: { ...editing.f, active: e.target.checked } })} /> Active</label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditing(null)}>Cancel</Button>
              <Button size="sm" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog open={!!confirm} danger title={`Delete breed ${confirm?.name}?`}
        body="Animals referencing this breed keep their stored breed name. Deleting cannot be undone."
        confirmLabel="Delete" busy={busy}
        onConfirm={async () => { setBusy(true); try { await deleteBreed(confirm!.id); setNotice('Breed deleted.'); setConfirm(null); refresh() } catch { setErr('Delete failed.') } finally { setBusy(false) } }}
        onCancel={() => setConfirm(null)} />
    </div>
  )
}
