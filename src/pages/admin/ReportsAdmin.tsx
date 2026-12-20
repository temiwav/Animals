import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { listAdminOrders, listTransactions, listAdminAnimals, listCustomers, listDeliveries } from '@/services/admin'
import { Button, Field, Input } from '@/components/ui'
import { PageTitle, Card, Loading, ErrorBox, StatCard, Table, Th, Td } from './shared'

const money = (c: number, cur = 'USD') => `${(c / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })} ${cur}`
const day = (d: Date) => d.toISOString().slice(0, 10)
const ts = (v: any) => v?.toDate?.() ?? (v ? new Date(v) : null)

function csv(rows: (string | number)[][], name: string) {
  const text = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

export default function ReportsAdmin() {
  const today = new Date()
  const [from, setFrom] = useState(day(new Date(today.getTime() - 30 * 864e5)))
  const [to, setTo] = useState(day(today))

  const orders = useQuery({ queryKey: ['rep-orders'], queryFn: () => listAdminOrders() })
  const txs = useQuery({ queryKey: ['rep-tx'], queryFn: () => listTransactions() })
  const animals = useQuery({ queryKey: ['rep-animals'], queryFn: () => listAdminAnimals() })
  const customers = useQuery({ queryKey: ['rep-customers'], queryFn: () => listCustomers() })
  const deliveries = useQuery({ queryKey: ['rep-del'], queryFn: () => listDeliveries() })

  const loading = orders.isLoading || txs.isLoading || animals.isLoading
  if (loading) return <Loading />
  if (orders.error) return <ErrorBox>{(orders.error as Error).message}</ErrorBox>

  const lo = new Date(`${from}T00:00:00`), hi = new Date(`${to}T23:59:59`)
  const inRange = (v: any) => { const d = ts(v); return d && d >= lo && d <= hi }
  const ords = (orders.data ?? []).filter((o: any) => inRange(o.createdAt))
  const paid = (txs.data ?? []).filter((t: any) => t.status === 'paid' && inRange(t.updatedAt ?? t.createdAt))
  const revenue = paid.reduce((s: number, t: any) => s + (t.amountCents ?? 0), 0)
  const refunds = (txs.data ?? []).filter((t: any) => t.kind === 'refund' && inRange(t.updatedAt ?? t.createdAt))

  const byStatus = (rows: any[], f: string): Record<string, number> =>
    rows.reduce((m: Record<string, number>, r: any) => ({ ...m, [r[f] ?? '—']: (m[r[f] ?? '—'] ?? 0) + 1 }), {})
  const ordersByStatus = byStatus(ords, 'status')
  const animalsByStatus = byStatus(animals.data ?? [], 'status')
  const delsByStatus = byStatus((deliveries.data ?? []).filter((d: any) => inRange(d.createdAt)), 'status')
  const newCustomers = (customers.data ?? []).filter((c: any) => inRange(c.createdAt)).length
  const daily = useMemo(() => {
    const m: Record<string, number> = {}
    for (const t of paid) { const d = day(ts(t.updatedAt ?? t.createdAt)!); m[d] = (m[d] ?? 0) + t.amountCents }
    return Object.entries(m).sort()
  }, [txs.data, from, to])

  const exportOrders = () => csv(
    [['Order', 'Status', 'Payment', 'Total', 'Currency', 'Placed'],
      ...ords.map((o: any) => [o.orderCode ?? o.id, o.status, o.paymentStatus, (o.totalCents ?? 0) / 100, o.currency ?? 'USD', ts(o.createdAt)?.toISOString() ?? ''])],
    `orders-${from}-${to}.csv`,
  )
  const exportTx = () => csv(
    [['Reference', 'Status', 'Kind', 'Amount', 'Currency', 'Updated'],
      ...(txs.data ?? []).filter((t: any) => inRange(t.updatedAt ?? t.createdAt)).map((t: any) => [t.reference, t.status, t.kind, (t.amountCents ?? 0) / 100, t.currency ?? 'USD', ts(t.updatedAt ?? t.createdAt)?.toISOString() ?? ''])],
    `transactions-${from}-${to}.csv`,
  )

  return (
    <div>
      <PageTitle title="Reports & Analytics" sub="Calculated from live records — no sample data."
        action={<div className="flex items-end gap-2">
          <Field label="From"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="To"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Revenue" value={money(revenue)} tone="green" sub={`${paid.length} paid transactions`} />
        <StatCard label="Orders" value={ords.length} sub={`${refunds.length} refunds`} />
        <StatCard label="New customers" value={newCustomers} />
        <StatCard label="Deliveries" value={(deliveries.data ?? []).filter((d: any) => inRange(d.createdAt)).length} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <Card>
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Orders by status</h2>
            <Button variant="ghost" size="sm" onClick={exportOrders}><Download className="h-4 w-4" /> CSV</Button></div>
          <Table><tbody>
            {Object.entries(ordersByStatus).map(([s, n]: [string, number]) => <tr key={s}><Td>{s}</Td><Td className="text-right font-semibold">{n}</Td></tr>)}
            {!Object.keys(ordersByStatus).length && <tr><Td>—</Td></tr>}
          </tbody></Table>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Animal inventory</h2>
          <Table><tbody>
            {Object.entries(animalsByStatus).map(([s, n]: [string, number]) => <tr key={s}><Td>{s}</Td><Td className="text-right font-semibold">{n}</Td></tr>)}
          </tbody></Table>
        </Card>
        <Card>
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Deliveries by status</h2>
            <Button variant="ghost" size="sm" onClick={exportTx}><Download className="h-4 w-4" /> Tx CSV</Button></div>
          <Table><tbody>
            {Object.entries(delsByStatus).map(([s, n]: [string, number]) => <tr key={s}><Td>{s}</Td><Td className="text-right font-semibold">{n}</Td></tr>)}
            {!Object.keys(delsByStatus).length && <tr><Td>—</Td></tr>}
          </tbody></Table>
        </Card>
      </div>

      <Card className="mt-5">
        <h2 className="mb-3 font-semibold">Daily revenue</h2>
        <Table>
          <thead><tr><Th>Date</Th><Th className="text-right">Revenue</Th></tr></thead>
          <tbody>
            {daily.map(([d, c]) => <tr key={d}><Td>{d}</Td><Td className="text-right">{money(c)}</Td></tr>)}
            {!daily.length && <tr><Td colSpan={2}>No paid transactions in range.</Td></tr>}
          </tbody>
        </Table>
      </Card>
    </div>
  )
}
