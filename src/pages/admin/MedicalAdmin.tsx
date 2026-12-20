import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, CheckCircle2, XCircle, FileText, Upload, ExternalLink, Eye, EyeOff } from 'lucide-react'
import { listAdminAnimals, listMedicalRecords, listMedicalDocuments, saveMedicalRecord } from '@/services/admin'
import { callApi, ApiError } from '@/services/api'
import { uploadMedicalDocument } from '@/services/images'
import { useAuth } from '@/contexts/AuthContext'
import { Button, Field, Input, Select, Badge } from '@/components/ui'
import { PageTitle, Table, Th, Td, Loading, ErrorBox, Empty, Notice } from './shared'

const RECORD_TYPES = ['examination', 'vaccination', 'deworming', 'parasite_treatment', 'diagnosis', 'treatment', 'surgery', 'allergy', 'other']
const STATUS_TONE: Record<string, 'green' | 'orange' | 'red' | 'neutral' | 'outline'> = {
  verified: 'green', pending_review: 'orange', pending: 'orange', rejected: 'red', expired: 'neutral', not_submitted: 'neutral',
}
const recId = () => 'med-' + crypto.randomUUID().slice(0, 10)

interface RecForm {
  recordType: string; examinedAt: string; providerName: string; vetName: string; vetRegNo: string
  findings: string; treatment: string; medication: string; vaccineName: string; nextAppointment: string; internalNotes: string
}
const EMPTY: RecForm = { recordType: 'examination', examinedAt: '', providerName: '', vetName: '', vetRegNo: '', findings: '', treatment: '', medication: '', vaccineName: '', nextAppointment: '', internalNotes: '' }

export default function MedicalAdmin() {
  const qc = useQueryClient()
  const { hasRole } = useAuth()
  const canVerify = hasRole(['veterinarian', 'superAdmin', 'storeManager'])
  const [animalId, setAnimalId] = useState('')
  const [editing, setEditing] = useState<RecForm | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [docsFor, setDocsFor] = useState<string | null>(null) // recordId with open docs panel

  const { data: animals } = useQuery({
    queryKey: ['admin-animals-med'], queryFn: () => listAdminAnimals([]),
  })
  const { data: records, isLoading } = useQuery({
    queryKey: ['med-records', animalId], queryFn: () => listMedicalRecords(animalId), enabled: !!animalId,
  })

  const create = async () => {
    if (!editing || !animalId) return
    try {
      await saveMedicalRecord(animalId, recId(), {
        ...editing, status: 'pending_review', animalId,
        createdAt: new Date().toISOString(),
      })
      setNotice('Record created — pending verification.'); setEditing(null)
      qc.invalidateQueries({ queryKey: ['med-records', animalId] })
    } catch { setErr('Save failed — requires veterinarian/storeManager/superAdmin.') }
  }

  const verify = async (recordId: string, approve: boolean) => {
    const reason = approve ? undefined : prompt('Rejection reason') ?? undefined
    setBusyId(recordId); setErr(null)
    try {
      await callApi('verifyMedicalRecord', { animalId, recordId, approve, reason })
      setNotice(approve ? 'Record verified.' : 'Record rejected.')
      qc.invalidateQueries({ queryKey: ['med-records', animalId] })
    } catch (e) {
      setErr((e as ApiError)?.status === 503 ? 'Verification endpoint requires the deployed Worker backend.'
        : (e as Error).message)
    } finally { setBusyId(null) }
  }

  return (
    <div>
      <PageTitle title="Medical Records" sub="Veterinary history per animal — verification is role-gated and audited." />
      <Notice msg={notice} />{err && <ErrorBox>{err}</ErrorBox>}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select value={animalId} onChange={(e) => setAnimalId(e.target.value)} className="w-72">
          <option value="">Select an animal…</option>
          {animals?.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.animalCode ?? a.id})</option>)}
        </Select>
        {animalId && <Button size="sm" variant="outline" onClick={() => setEditing(EMPTY)}><Plus className="h-4 w-4" /> New record</Button>}
      </div>

      {!animalId ? <Empty>Select an animal to view its medical records.</Empty>
        : isLoading ? <Loading /> : !records?.length ? <Empty>No medical records — nothing is presented as verified.</Empty> : (
          <Table>
            <thead><tr><Th>Type</Th><Th>Examined</Th><Th>Provider / vet</Th><Th>Findings</Th><Th>Status</Th><Th>Docs</Th><Th /></tr></thead>
            <tbody>{records.map((r) => (
              <tr key={r.id}>
                <Td className="capitalize">{String(r.recordType ?? '').replace(/_/g, ' ')}</Td>
                <Td>{r.examinedAt ?? '—'}</Td>
                <Td>{r.providerName ?? '—'}{r.vetName ? ` · ${r.vetName}` : ''}</Td>
                <Td className="max-w-xs truncate">{r.findings ?? r.diagnosis ?? '—'}</Td>
                <Td><Badge tone={STATUS_TONE[r.status] ?? 'outline'}>{String(r.status ?? 'pending').replace(/_/g, ' ')}</Badge>
                  {r.verifiedAt?.toDate && <p className="mt-0.5 text-[10px] text-ink/45">{r.verifiedAt.toDate().toLocaleDateString()}</p>}</Td>
                <Td><Button size="sm" variant="outline" onClick={() => setDocsFor(docsFor === r.id ? null : r.id)} title="Private documents">
                  <FileText className="h-4 w-4" /></Button></Td>
                <Td>{canVerify && r.status !== 'verified' && (
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" disabled={busyId === r.id} onClick={() => verify(r.id, true)} title="Verify"><CheckCircle2 className="h-4 w-4 text-green" /></Button>
                    <Button size="sm" variant="outline" disabled={busyId === r.id} onClick={() => verify(r.id, false)} title="Reject"><XCircle className="h-4 w-4 text-red-600" /></Button>
                  </div>)}
                </Td>
              </tr>
            ))}</tbody>
          </Table>
        )}

      {docsFor && animalId && (
        <DocsPanel animalId={animalId} recordId={docsFor} canVerify={canVerify}
          onError={setErr} onDone={() => qc.invalidateQueries({ queryKey: ['med-docs', animalId, docsFor] })} />
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setEditing(null)} />
          <div className="relative w-full max-w-2xl rounded-2xl bg-white p-6">
            <h3 className="font-display text-lg font-semibold">New medical record</h3>
            <p className="mt-1 text-xs text-ink/50">Created as <b>pending review</b> — uploading/editing never marks a record verified.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Record type"><Select value={editing.recordType} onChange={(e) => setEditing({ ...editing, recordType: e.target.value })}>{RECORD_TYPES.map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}</Select></Field>
              <Field label="Examination date"><Input type="date" value={editing.examinedAt} onChange={(e) => setEditing({ ...editing, examinedAt: e.target.value })} /></Field>
              <Field label="Veterinary provider"><Input value={editing.providerName} onChange={(e) => setEditing({ ...editing, providerName: e.target.value })} /></Field>
              <Field label="Veterinary professional"><Input value={editing.vetName} onChange={(e) => setEditing({ ...editing, vetName: e.target.value })} /></Field>
              <Field label="Vet registration no."><Input value={editing.vetRegNo} onChange={(e) => setEditing({ ...editing, vetRegNo: e.target.value })} /></Field>
              <Field label="Vaccine name (if vaccination)"><Input value={editing.vaccineName} onChange={(e) => setEditing({ ...editing, vaccineName: e.target.value })} /></Field>
              <div className="sm:col-span-2"><Field label="Diagnosis / findings"><textarea className="input-field" rows={2} value={editing.findings} onChange={(e) => setEditing({ ...editing, findings: e.target.value })} /></Field></div>
              <Field label="Treatment"><Input value={editing.treatment} onChange={(e) => setEditing({ ...editing, treatment: e.target.value })} /></Field>
              <Field label="Medication"><Input value={editing.medication} onChange={(e) => setEditing({ ...editing, medication: e.target.value })} /></Field>
              <Field label="Next appointment"><Input type="date" value={editing.nextAppointment} onChange={(e) => setEditing({ ...editing, nextAppointment: e.target.value })} /></Field>
              <Field label="Internal notes"><Input value={editing.internalNotes} onChange={(e) => setEditing({ ...editing, internalNotes: e.target.value })} /></Field>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditing(null)}>Cancel</Button>
              <Button size="sm" onClick={create}>Create record</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ------------------------- private documents (Cloudinary authenticated type)
// Uploads go through signed Worker calls; files are NEVER public URLs. Staff
// verify a document before any purchaser can see it; a 10-minute signed URL is
// issued on demand by generateMedicalDocumentAccess.
function DocsPanel({ animalId, recordId, canVerify, onError, onDone }: {
  animalId: string; recordId: string; canVerify: boolean
  onError: (m: string | null) => void; onDone: () => void
}) {
  const qc = useQueryClient()
  const [busy, setBusy] = useState<string | null>(null)
  const [shareDoc, setShareDoc] = useState<Record<string, unknown> | null>(null)
  const key = ['med-docs', animalId, recordId]
  const { data: docs } = useQuery({ queryKey: key, queryFn: () => listMedicalDocuments(animalId, recordId) })

  const upload = async (file?: File | null) => {
    if (!file) return
    setBusy('upload'); onError(null)
    try {
      const up = await uploadMedicalDocument(file, animalId, recordId)
      await callApi('registerMedicalDocument', { animalId, recordId, publicId: up.publicId, filename: file.name, bytes: up.bytes, format: up.format })
      qc.invalidateQueries({ queryKey: key }); onDone()
    } catch (e) { onError((e as Error).message) } finally { setBusy(null) }
  }

  const verifyDoc = async (d: Record<string, unknown>, approve: boolean, customerVisible = false) => {
    setBusy(String(d.id)); onError(null)
    try {
      await callApi('verifyMedicalRecord', { animalId, recordId, documentId: d.id, approve, customerVisible })
      qc.invalidateQueries({ queryKey: key })
    } catch (e) { onError((e as Error).message) } finally { setBusy(null) }
  }

  const open = async (d: Record<string, unknown>) => {
    setBusy(String(d.id)); onError(null)
    try {
      const { url } = await callApi<Record<string, unknown>, { url: string }>('generateMedicalDocumentAccess', { animalId, recordId, documentId: d.id })
      window.open(url, '_blank', 'noopener')
    } catch (e) { onError((e as Error).message) } finally { setBusy(null) }
  }

  return (
    <div className="mt-4 rounded-2xl border border-ink/10 bg-white p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-display font-semibold">Private documents — {recordId}</h3>
        <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-ink/10 px-3 py-1.5 text-xs font-medium hover:bg-beige/50 ${busy === 'upload' ? 'opacity-50' : ''}`}>
          <Upload className="h-3.5 w-3.5" /> Upload private document
          <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" disabled={busy === 'upload'} onChange={(e) => upload(e.target.files?.[0])} />
        </label>
      </div>
      <p className="mb-3 text-[11px] text-ink/45">
        Stored as Cloudinary <code>authenticated</code> assets — no public URL. Purchasers see a document only after
        verification <i>and</i> customer-visibility is enabled by staff.
      </p>
      {!docs?.length ? <Empty>No documents uploaded for this record.</Empty> : (
        <div className="space-y-2">
          {docs.map((d) => (
            <div key={String(d.id)} className="flex flex-wrap items-center gap-3 rounded-xl border border-ink/10 px-3 py-2 text-sm">
              <FileText className="h-4 w-4 text-ink/40" />
              <span className="font-medium">{String(d.filename ?? d.publicId ?? d.id)}</span>
              <Badge tone={STATUS_TONE[String(d.status)] ?? 'outline'}>{String(d.status ?? 'pending_review').replace(/_/g, ' ')}</Badge>
              {d.customerVisible === true && <Badge tone="green">customer-visible</Badge>}
              <span className="ml-auto flex gap-1.5">
                <Button size="sm" variant="outline" disabled={busy === d.id} onClick={() => open(d)} title="Open via signed URL"><ExternalLink className="h-4 w-4" /></Button>
                {canVerify && d.status !== 'verified' && <>
                  <Button size="sm" variant="outline" disabled={busy === d.id} onClick={() => verifyDoc(d, true)} title="Verify"><CheckCircle2 className="h-4 w-4 text-green" /></Button>
                  <Button size="sm" variant="outline" disabled={busy === d.id} onClick={() => verifyDoc(d, false)} title="Reject"><XCircle className="h-4 w-4 text-red-600" /></Button>
                </>}
                {canVerify && d.status === 'verified' && (
                  <Button size="sm" variant="outline" disabled={busy === d.id} title="Toggle purchaser visibility"
                    onClick={() => d.customerVisible === true ? setShareDoc(d) : verifyDoc(d, true, true)}>
                    {d.customerVisible === true ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>)}
              </span>
            </div>
          ))}
        </div>
      )}
      {shareDoc && (
        <div className="mt-3 flex items-center justify-between rounded-xl bg-orange/10 px-4 py-3 text-sm">
          <span>Hide this document from the purchaser?</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setShareDoc(null)}>Cancel</Button>
            <Button size="sm" onClick={async () => { await verifyDoc(shareDoc, true, false); setShareDoc(null) }}>Hide</Button>
          </div>
        </div>
      )}
    </div>
  )
}
