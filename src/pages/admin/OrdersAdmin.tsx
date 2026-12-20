import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { where } from 'firebase/firestore'
import { listAdminOrders, orderItems, orderStatusHistory } from '@/services/admin'
import { callApi, ApiError } from '@/services/api'
import { formatPrice } from '@/lib/format'
import { Button, Input, Select, Badge } from '@/components/ui'
import { PageTitle, Table, Th, Td, Loading, ErrorBox, Empty, ConfirmDialog, Notice, useSearch } from './shared'

const NEXT: Record<string, string[]> = {
  pending_payment: ['cancelled'], confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'], shipped: ['delivered'],
}
const TONE: Record<string, 'green' | 'orange' | 'red' | 'neutral' | 'outline'> = {
  delivered: 'green', confirmed: 'green', shipped: 'green', processing: 'orange',
  pending_payment: 'orange', cancelled: 'red', refunded: 'red',
}

export default function OrdersAdmin() {
  const qc = useQueryClient()
  const [status, setStatus] = useState('')
  const [payStatus, setPayStatus] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [pending, setPending] = useState<{ orderId: string; to: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const filters = [
    ...(status ? [where('status', '==', status)] : []),
    ...(payStatus ? [where('paymentStatus', '==', payStatus)] : []),
  ]
  const { data: orders, isLoading, isError } = useQuery({
    queryKey: ['admin-orders', status, payStatus], queryFn: () => listAdminOrders(filters),
  })
  const { q, setQ, filtered } = useSearch(orders, (o, s) =>
    [o.orderCode, o.email, o.recipientName, o.id].some((v) => String(v ?? '').toLowerCase().includes(s)))

  const transition = async () => {
    if (!pending) return
    setBusy(true); setErr(null)
    try {
      await callApi('adminUpdateOrderStatus', { orderId: pending.orderId, status: pending.to })
      setNotice(`Order moved to ${pending.to}.`); setPending(null)
      qc.invalidateQueries({ queryKey: ['admin-orders'] })
    } catch (e) {
      setErr((e as ApiError)?.status === 503 ? 'Status changes require the deployed Worker backend.' : (e as Error).message)
    } finally { setBusy(false) }
  }

  return (
    <div>
      <PageTitle title="Orders" sub="Fulfilment management — payment status is set only by verified payments." />
      <Notice msg={notice} />{err && <ErrorBox>{err}</ErrorBox>}
      <div className="mb-4 flex flex-wrap gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search order / email" className="w-56" />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-44">
          <option value="">All statuses</option>
          {Object.keys(NEXT).concat(['delivered', 'refunded']).map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
        </Select>
        <Select value={payStatus} onChange={(e) => setPayStatus(e.target.value)} className="w-44">
          <option value="">All payments</option>
          {['unpaid', 'partially_paid', 'paid', 'refunded'].map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
      </div>

      {isLoading ? <Loading /> : isError ? <ErrorBox>Could not load orders.</ErrorBox> : filtered.length === 0 ? <Empty>No orders.</Empty> : (
        <Table>
          <thead><tr><Th>Order</Th><Th>Customer</Th><Th>Total</Th><Th>Status</Th><Th>Payment</Th><Th /></tr></thead>
          <tbody>{filtered.map((o) => (
            <OrderRow key={o.id} o={o} open={openId === o.id} onToggle={() => setOpenId(openId === o.id ? null : o.id)}
              onTransition={(to) => setPending({ orderId: o.id, to })} />
          ))}</tbody>
        </Table>
      )}

      <ConfirmDialog open={!!pending} busy={busy} danger={pending?.to === 'cancelled'}
        title={`Move order to "${pending?.to}"?`}
        body={pending?.to === 'cancelled' ? 'Cancelling releases the reserved animals back to available.' : 'This records a fulfilment transition in the order history.'}
        confirmLabel="Confirm" onConfirm={transition} onCancel={() => setPending(null)} />
    </div>
  )
}

function OrderRow({ o, open, onToggle, onTransition }: { o: Record<string, any>; open: boolean; onToggle: () => void; onTransition: (to: string) => void }) {
  const { data: items } = useQuery({ queryKey: ['order-items', o.id], queryFn: () => orderItems(o.id), enabled: open })
  const { data: history } = useQuery({ queryKey: ['order-hist', o.id], queryFn: () => orderStatusHistory(o.id), enabled: open })
  const next = NEXT[o.status] ?? []
  return (
    <>
      <tr className="cursor-pointer" onClick={onToggle}>
        <Td><span className="font-medium">{o.orderCode ?? o.id}</span>
          <p className="text-xs text-ink/45">{o.placedAt?.toDate?.().toLocaleString?.() ?? ''}</p></Td>
        <Td>{o.recipientName ?? o.email ?? '—'}</Td>
        <Td>{o.totalCents != null ? formatPrice(o.totalCents / 100) : '—'}
          {o.podCommitmentCents != null && <p className="text-xs text-ink/45">POD {formatPrice(o.podCommitmentCents / 100)} + {formatPrice((o.podBalanceCents ?? 0) / 100)}</p>}</Td>
        <Td><Badge tone={TONE[o.status] ?? 'outline'}>{String(o.status).replace(/_/g, ' ')}</Badge></Td>
        <Td>{o.paymentStatus ?? '—'}<p className="text-xs text-ink/45">{o.paymentMethod === 'pod' ? 'POD' : 'online'}</p></Td>
        <Td><div className="flex items-center gap-1.5">
          {next.map((to) => <Button key={to} size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); onTransition(to) }}>{to}</Button>)}
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </div></Td>
      </tr>
      {open && (
        <tr><Td colSpan={6} className="bg-beige/30">
          <div className="grid gap-4 sm:grid-cols-2 text-xs">
            <div>
              <p className="mb-1 font-semibold">Items</p>
              {!items?.length ? <p className="text-ink/50">—</p> : items.map((i) => (
                <p key={i.id}>{i.name} ({i.animalCode}) — {formatPrice(i.finalPriceCents / 100)}</p>))}
              <p className="mt-2 font-semibold">Delivery</p>
              <p className="text-ink/60">{o.deliveryMethod} {o.deliveryAddress ? `→ ${[o.deliveryAddress.city, o.deliveryAddress.country].filter(Boolean).join(', ')}` : ''}</p>
            </div>
            <div>
              <p className="mb-1 font-semibold">Status history</p>
              {!history?.length ? <p className="text-ink/50">—</p> : history.map((h) => (
                <p key={h.id}>{h.from} → <b>{h.to}</b> {h.at?.toDate?.().toLocaleString?.() ?? ''}</p>))}
            </div>
          </div>
        </Td></tr>
      )}
    </>
  )
}
