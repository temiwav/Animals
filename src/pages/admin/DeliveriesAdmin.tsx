import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { listDeliveries, listAdminOrders } from '@/services/admin'
import { callApi, ApiError } from '@/services/api'
import { Button, Field, Input, Select, Badge } from '@/components/ui'
import { PageTitle, Table, Th, Td, Loading, ErrorBox, Empty, Notice, useSearch } from './shared'

const STATUSES = ['pending', 'assigned', 'dispatched', 'in_transit', 'delivered', 'failed', 'cancelled']
const TONE: Record<string, 'green' | 'orange' | 'red' | 'neutral' | 'outline'> = {
  delivered: 'green', dispatched: 'orange', in_transit: 'orange', assigned: 'orange',
  pending: 'neutral', failed: 'red', cancelled: 'red',
}

interface Form { orderId: string; status: string; courierName: string; courierPhone: string; courierCompany: string; trackingRef: string; notes: string; deliveryId?: string }

export default function DeliveriesAdmin() {
  const qc = useQueryClient()
  const { data: deliveries, isLoading, isError } = useQuery({ queryKey: ['admin-deliveries'], queryFn: listDeliveries })
  const { data: orders } = useQuery({ queryKey: ['admin-orders-del'], queryFn: () => listAdminOrders() })
  const { q, setQ, filtered } = useSearch(deliveries, (d, s) =>
    [d.orderCode, d.courierName, d.trackingRef, d.orderId].some((v) => String(v ?? '').toLowerCase().includes(s)))
  const [form, setForm] = useState<Form | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const open = (d?: Record<string, any>) => setForm(d
    ? { orderId: d.orderId, status: d.status ?? 'pending', courierName: d.courierName ?? '', courierPhone: d.courierPhone ?? '', courierCompany: d.courierCompany ?? '', trackingRef: d.trackingRef ?? '', notes: d.notes ?? '', deliveryId: d.id }
    : { orderId: '', status: 'pending', courierName: '', courierPhone: '', courierCompany: '', trackingRef: '', notes: '' })

  const save = async () => {
    if (!form?.orderId) { setErr('Select an order'); return }
    setBusy(true); setErr(null)
    try {
      await callApi('adminSaveDelivery', form)
      setNotice('Delivery saved.'); setForm(null)
      qc.invalidateQueries({ queryKey: ['admin-deliveries'] })
    } catch (e) {
      setErr((e as ApiError)?.status === 503 ? 'Delivery writes require the deployed Worker backend.' : (e as Error).message)
    } finally { setBusy(false) }
  }

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => f ? { ...f, [k]: e.target.value } : f)

  return (
    <div>
      <PageTitle title="Deliveries" sub="Courier assignment and fulfilment tracking." action={<Button size="sm" onClick={() => open()}><Plus className="h-4 w-4" /> New delivery</Button>} />
      <Notice msg={notice} />{err && <ErrorBox>{err}</ErrorBox>}
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search order / courier / tracking" className="mb-4 w-72" />
      {isLoading ? <Loading /> : isError ? <ErrorBox>Could not load deliveries — staff role required.</ErrorBox>
        : filtered.length === 0 ? <Empty>No deliveries.</Empty> : (
          <Table>
            <thead><tr><Th>Order</Th><Th>Courier</Th><Th>Tracking</Th><Th>Status</Th><Th>Updated</Th><Th /></tr></thead>
            <tbody>{filtered.map((d) => (
              <tr key={d.id}>
                <Td className="font-medium">{d.orderCode ?? d.orderId}</Td>
                <Td>{d.courierName ?? '—'}{d.courierCompany ? <p className="text-xs text-ink/45">{d.courierCompany}</p> : null}</Td>
                <Td className="font-mono text-xs">{d.trackingRef ?? '—'}</Td>
                <Td><Badge tone={TONE[d.status] ?? 'outline'}>{String(d.status).replace(/_/g, ' ')}</Badge></Td>
                <Td>{d.updatedAt?.toDate?.().toLocaleDateString?.() ?? '—'}</Td>
                <Td><Button variant="outline" size="sm" onClick={() => open(d)}>Edit</Button></Td>
              </tr>
            ))}</tbody>
          </Table>
        )}

      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setForm(null)} />
          <div className="relative w-full max-w-lg rounded-2xl bg-white p-6">
            <h3 className="font-display text-lg font-semibold">{form.deliveryId ? 'Edit delivery' : 'New delivery'}</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Order">
                <Select value={form.orderId} onChange={set('orderId')} disabled={!!form.deliveryId}>
                  <option value="">Select order…</option>
                  {orders?.map((o) => <option key={o.id} value={o.id}>{o.orderCode ?? o.id} — {o.recipientName ?? o.email ?? ''}</option>)}
                </Select>
              </Field>
              <Field label="Status"><Select value={form.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}</Select></Field>
              <Field label="Courier name"><Input value={form.courierName} onChange={set('courierName')} /></Field>
              <Field label="Courier phone"><Input value={form.courierPhone} onChange={set('courierPhone')} /></Field>
              <Field label="Courier company"><Input value={form.courierCompany} onChange={set('courierCompany')} /></Field>
              <Field label="Tracking reference"><Input value={form.trackingRef} onChange={set('trackingRef')} /></Field>
              <div className="sm:col-span-2"><Field label="Notes"><Input value={form.notes} onChange={set('notes')} /></Field></div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setForm(null)}>Cancel</Button>
              <Button size="sm" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
