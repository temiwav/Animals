import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Package, Loader2, ChevronDown, ChevronUp, CreditCard, FileText, ExternalLink } from 'lucide-react'
import { Badge, Button } from '@/components/ui'
import { useAuth } from '@/contexts/AuthContext'
import { listMyOrders, getMyOrder, type OrderSummary } from '@/services/orderHistory'
import { paymentService } from '@/services/payments'
import { callApi } from '@/services/api'
import { formatPrice } from '@/lib/format'

const STATUS_TONE: Record<string, 'green' | 'orange' | 'red' | 'neutral' | 'outline'> = {
  delivered: 'green', confirmed: 'green', shipped: 'green',
  pending_payment: 'orange', processing: 'orange',
  cancelled: 'red', refunded: 'red',
}

export default function Orders() {
  const { user } = useAuth()
  const { data: orders, isLoading, isError } = useQuery({
    queryKey: ['my-orders', user?.uid],
    queryFn: () => listMyOrders(user!.uid),
    enabled: Boolean(user),
  })

  return (
    <div className="container-paw max-w-3xl py-10">
      <h1 className="font-display text-3xl font-semibold">Order history</h1>
      <p className="mt-1 text-sm text-ink/55">Your PawMart animal purchases.</p>
      {isLoading && <div className="mt-10 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-green" /></div>}
      {isError && <p className="mt-8 rounded-2xl bg-red-50 p-4 text-sm text-red-700">Could not load your orders. Please try again.</p>}
      {orders && orders.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 p-10 text-center text-sm text-ink/55">
          No orders yet.
        </div>
      )}
      <ul className="mt-8 space-y-4">
        {orders?.map((o) => <OrderCard key={o.id} order={o} />)}
      </ul>
    </div>
  )
}

function OrderCard({ order }: { order: OrderSummary }) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const { data: detail, isLoading } = useQuery({
    queryKey: ['order', order.id],
    queryFn: () => getMyOrder(user!.uid, order.id),
    enabled: open,
  })

  return (
    <li className="rounded-2xl border border-ink/10 bg-white p-5">
      <button className="flex w-full flex-wrap items-center justify-between gap-2 text-left" onClick={() => setOpen(!open)}>
        <div>
          <p className="font-semibold">{order.orderCode ?? order.id}</p>
          <p className="text-xs text-ink/50">
            {order.placedAt?.toDate?.().toLocaleDateString?.() ?? ''}
            {order.deliveryMethod ? ` · ${order.deliveryMethod}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-bold text-green">{order.totalCents != null ? formatPrice(order.totalCents / 100) : ''}</span>
          <Badge tone={STATUS_TONE[order.status ?? ''] ?? 'outline'}>
            <Package className="h-3 w-3" /> {(order.status ?? 'processing').replace(/_/g, ' ')}
          </Badge>
          {open ? <ChevronUp className="h-4 w-4 text-ink/40" /> : <ChevronDown className="h-4 w-4 text-ink/40" />}
        </div>
      </button>
      {open && (
        <div className="mt-4 border-t border-ink/10 pt-4">
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-green" />
          ) : (
            <>
              <ul className="space-y-2 text-sm">
                {detail?.items?.map((i) => (
                  <li key={i.animalCode}>
                    <div className="flex justify-between">
                      <span>{i.name} <span className="text-ink/45">({i.animalCode})</span></span>
                      <span className="font-medium">{formatPrice(i.finalPriceCents / 100)}</span>
                    </div>
                    {i.animalId && <AnimalDocs animalId={i.animalId} />}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-ink/55">
                <span>Payment: {order.paymentMethod === 'pod' ? 'Payment on Delivery' : 'Online (Bachs)'} · {order.paymentStatus ?? 'unpaid'}</span>
                {order.podCommitmentCents != null && <span>Commitment: {formatPrice(order.podCommitmentCents / 100)}</span>}
                {order.podBalanceCents != null && <span>Balance on delivery: {formatPrice(order.podBalanceCents / 100)}</span>}
              </div>
              <PayButton order={order} />
            </>
          )}
        </div>
      )}
    </li>
  )
}

/** Verified medical documents shared with the purchaser — each opens via a
 *  short-lived signed URL issued by the backend after an entitlement check. */
function AnimalDocs({ animalId }: { animalId: string }) {
  const [err, setErr] = useState<string | null>(null)
  const { data } = useQuery({
    queryKey: ['shared-docs', animalId],
    queryFn: () => callApi<{ animalId: string }, { documents: { recordId: string; documentId: string; filename?: string | null }[] }>('listSharedMedicalDocuments', { animalId }),
    retry: false,
  })
  if (err || !data?.documents?.length) return null
  return (
    <div className="mt-1 flex flex-wrap gap-2">
      {data.documents.map((d) => (
        <button key={d.documentId} className="inline-flex items-center gap-1 rounded-lg border border-ink/10 px-2 py-1 text-xs text-ink/70 hover:bg-beige/50"
          onClick={async () => {
            try {
              const { url } = await callApi<Record<string, unknown>, { url: string }>('generateMedicalDocumentAccess', { animalId, recordId: d.recordId, documentId: d.documentId })
              window.open(url, '_blank', 'noopener')
            } catch { setErr('unavailable') }
          }}>
          <FileText className="h-3 w-3" /> {d.filename ?? 'Veterinary document'} <ExternalLink className="h-3 w-3" />
        </button>
      ))}
    </div>
  )
}

/** Retry/complete payment for an unpaid order — reuses the pending Bachs session. */
function PayButton({ order }: { order: OrderSummary }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  if (order.status !== 'pending_payment' || order.paymentStatus === 'paid' || order.paymentStatus === 'partially_paid') {
    return null
  }
  const label = order.paymentMethod === 'pod' && order.podCommitmentCents != null
    ? `Pay commitment — ${formatPrice(order.podCommitmentCents / 100)}`
    : `Pay now — ${formatPrice((order.totalCents ?? 0) / 100)}`
  return (
    <div className="mt-3">
      <Button size="sm" disabled={busy} onClick={async () => {
        setBusy(true); setErr(null)
        try {
          const init = await paymentService.initialize(order.id)
          window.location.assign(init.checkoutUrl)
        } catch {
          setErr('Payment service is unavailable right now — please try again shortly.')
          setBusy(false)
        }
      }}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />} {label}
      </Button>
      {err && <p className="mt-2 text-xs text-red-600">{err}</p>}
    </div>
  )
}
