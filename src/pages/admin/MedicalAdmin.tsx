import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, CheckCircle2, XCircle } from 'lucide-react'
import { listAdminAnimals, listMedicalRecords, saveMedicalRecord } from '@/services/admin'
import { callApi, ApiError } from '@/services/api'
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
            <thead><tr><Th>Type</Th><Th>Examined</Th><Th>Provider / vet</Th><Th>Findings</Th><Th>Status</Th><Th /></tr></thead>
            <tbody>{records.map((r) => (
              <tr key={r.id}>
                <Td className="capitalize">{String(r.recordType ?? '').replace(/_/g, ' ')}</Td>
                <Td>{r.examinedAt ?? '—'}</Td>
                <Td>{r.providerName ?? '—'}{r.vetName ? ` · ${r.vetName}` : ''}</Td>
                <Td className="max-w-xs truncate">{r.findings ?? r.diagnosis ?? '—'}</Td>
                <Td><Badge tone={STATUS_TONE[r.status] ?? 'outline'}>{String(r.status ?? 'pending').replace(/_/g, ' ')}</Badge>
                  {r.verifiedAt?.toDate && <p className="mt-0.5 text-[10px] text-ink/45">{r.verifiedAt.toDate().toLocaleDateString()}</p>}</Td>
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
