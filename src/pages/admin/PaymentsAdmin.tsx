import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { where } from 'firebase/firestore'
import { listTransactions } from '@/services/admin'
import { callApi, ApiError } from '@/services/api'
import { useAuth } from '@/contexts/AuthContext'
import { formatPrice } from '@/lib/format'
import { Button, Input, Select, Badge } from '@/components/ui'
import { PageTitle, Table, Th, Td, Loading, ErrorBox, Empty, ConfirmDialog, Notice, useSearch } from './shared'

const TONE: Record<string, 'green' | 'orange' | 'red' | 'neutral' | 'outline'> = {
  successful: 'green', processing: 'orange', pending: 'orange', failed: 'red',
  abandoned: 'neutral', refunded: 'red', partially_refunded: 'orange',
}

export default function PaymentsAdmin() {
  const qc = useQueryClient()
  const { hasRole } = useAuth()
  const canRefund = hasRole(['financeManager', 'superAdmin'])
  const [status, setStatus] = useState('')
  const [refund, setRefund] = useState<{ id: string; amountCents: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const { data: txs, isLoading, isError } = useQuery({
    queryKey: ['admin-txs', status],
    queryFn: () => listTransactions(status ? [where('status', '==', status)] : []),
  })
  const { q, setQ, filtered } = useSearch(txs, (t, s) =>
    [t.reference, t.orderCode, t.checkoutId, t.chargeId].some((v) => String(v ?? '').toLowerCase().includes(s)))

  const doRefund = async () => {
    if (!refund) return
    setBusy(true); setErr(null)
    try {
      const r = await callApi<{ transactionId: string; reason?: string }, { refundId: string; status: string }>(
        'refundPayment', { transactionId: refund.id, reason: 'Admin-initiated refund' })
      setNotice(`Refund ${r.refundId} → ${r.status} (completes via webhook).`)
      setRefund(null); qc.invalidateQueries({ queryKey: ['admin-txs'] })
    } catch (e) {
      setErr((e as ApiError)?.status === 503 ? 'Refunds require the deployed Worker + configured Bachs secrets.' : (e as Error).message)
    } finally { setBusy(false) }
  }

  return (
    <div>
      <PageTitle title="Payments" sub="Bachs transactions — statuses are set by the gateway webhook only." />
      <Notice msg={notice} />{err && <ErrorBox>{err}</ErrorBox>}
      <div className="mb-4 flex flex-wrap gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search reference / order / charge" className="w-72" />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-44">
          <option value="">All statuses</option>
          {Object.keys(TONE).map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
        </Select>
      </div>
      {isLoading ? <Loading /> : isError ? <ErrorBox>Could not load transactions — finance/staff role required.</ErrorBox>
        : filtered.length === 0 ? <Empty>No transactions yet.</Empty> : (
          <Table>
            <thead><tr><Th>Reference</Th><Th>Order</Th><Th>Amount</Th><Th>Method</Th><Th>Status</Th><Th>Date</Th><Th /></tr></thead>
            <tbody>{filtered.map((t) => (
              <tr key={t.id}>
                <Td><span className="font-mono text-xs">{t.reference}</span>{t.chargeId && <p className="text-[10px] text-ink/45">{t.chargeId}</p>}</Td>
                <Td>{t.orderCode ?? '—'}</Td>
                <Td>{formatPrice(t.amountCents / 100)} {t.currency}</Td>
                <Td className="capitalize">{t.kind === 'pod_commitment' ? 'POD commitment' : 'online'}</Td>
                <Td><Badge tone={TONE[t.status] ?? 'outline'}>{String(t.status).replace(/_/g, ' ')}</Badge></Td>
                <Td>{t.createdAt?.toDate?.().toLocaleDateString?.() ?? '—'}</Td>
                <Td>{canRefund && t.status === 'successful' && (
                  <Button size="sm" variant="outline" onClick={() => setRefund({ id: t.id, amountCents: t.amountCents })}>Refund</Button>)}
                </Td>
              </tr>
            ))}</tbody>
          </Table>
        )}

      <ConfirmDialog open={!!refund} danger busy={busy}
        title={`Refund ${refund ? formatPrice(refund.amountCents / 100) : ''}?`}
        body="This calls the Bachs refund API. The transaction becomes refunded once the refund.paid webhook confirms."
        confirmLabel="Refund" onConfirm={doRefund} onCancel={() => setRefund(null)} />
    </div>
  )
}
