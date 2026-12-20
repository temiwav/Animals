import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { adminStats, revenueCents, listAdminOrders, listAdminAnimals, listAuditLogs } from '@/services/admin'
import { formatPrice } from '@/lib/format'
import { PageTitle, StatCard, Card, Loading, ErrorBox, Empty, Table, Th, Td } from './shared'

export default function Dashboard() {
  const stats = useQuery({ queryKey: ['admin-stats'], queryFn: adminStats, staleTime: 60_000 })
  const revenue = useQuery({ queryKey: ['admin-revenue'], queryFn: revenueCents, staleTime: 60_000 })
  const recentOrders = useQuery({ queryKey: ['admin-recent-orders'], queryFn: () => listAdminOrders(), staleTime: 30_000 })
  const recentAnimals = useQuery({ queryKey: ['admin-recent-animals'], queryFn: () => listAdminAnimals(), staleTime: 30_000 })
  const activity = useQuery({ queryKey: ['admin-activity'], queryFn: () => listAuditLogs(10), staleTime: 30_000 })

  if (stats.isLoading) return <Loading />
  if (stats.isError) return <ErrorBox>Could not load statistics — check your staff permissions and connection.</ErrorBox>
  const s = stats.data!

  return (
    <div>
      <PageTitle title="Overview" sub="Live figures from Firestore." />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        <StatCard label="Total animals" value={s.animals} sub={`${s.dogs} dogs · ${s.cats} cats`} />
        <StatCard label="Available" value={s.available} tone="green" />
        <StatCard label="Reserved" value={s.reserved} tone="orange" />
        <StatCard label="Sold" value={s.sold} />
        <StatCard label="Unpublished" value={s.unpublished} />
        <StatCard label="Customers" value={s.customers} />
        <StatCard label="Orders" value={s.orders} sub={`${s.pendingOrders} pending · ${s.deliveredOrders} delivered`} />
        <StatCard label="Revenue" value={formatPrice((revenue.data ?? 0) / 100)} tone="green" sub={`${s.paidTx}/${s.transactions} successful payments`} />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Recent orders</h2>
            <Link to="/admin/orders" className="text-xs font-medium text-green">View all</Link>
          </div>
          {!recentOrders.data?.length ? <Empty>No orders yet.</Empty> : (
            <Table>
              <thead><tr><Th>Order</Th><Th>Total</Th><Th>Status</Th><Th>Payment</Th></tr></thead>
              <tbody>
                {recentOrders.data.slice(0, 6).map((o) => (
                  <tr key={o.id}>
                    <Td><span className="font-medium">{o.orderCode ?? o.id}</span></Td>
                    <Td>{o.totalCents != null ? formatPrice(o.totalCents / 100) : '—'}</Td>
                    <Td className="capitalize">{String(o.status ?? '').replace(/_/g, ' ')}</Td>
                    <Td>{o.paymentStatus ?? '—'}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Recently added animals</h2>
            <Link to="/admin/animals" className="text-xs font-medium text-green">Manage</Link>
          </div>
          {!recentAnimals.data?.length ? <Empty>No animals.</Empty> : (
            <ul className="divide-y divide-ink/5">
              {recentAnimals.data.slice(0, 6).map((a) => (
                <li key={a.id} className="flex items-center justify-between py-2 text-sm">
                  <span>{a.name} <span className="text-ink/45">({a.animalCode ?? a.id})</span></span>
                  <span className="text-xs capitalize text-ink/55">{a.categorySlug === 'cats' ? 'cat' : 'dog'} · {a.status}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="xl:col-span-2">
          <h2 className="mb-3 font-semibold">Recent administrative activity</h2>
          {!activity.data?.length ? <Empty>No recorded actions yet.</Empty> : (
            <ul className="divide-y divide-ink/5 text-xs">
              {activity.data.map((l) => (
                <li key={l.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span><b>{l.action}</b> on {l.collection}/{l.docId}</span>
                  <span className="text-ink/45">{l.at?.toDate?.().toLocaleString?.() ?? ''} · {String(l.uid ?? '').slice(0, 8)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
