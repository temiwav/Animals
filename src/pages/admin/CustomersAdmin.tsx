import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { listCustomers, customerOrders } from '@/services/admin'
import { formatPrice } from '@/lib/format'
import { Input, Badge } from '@/components/ui'
import { PageTitle, Table, Th, Td, Loading, ErrorBox, Empty, useSearch } from './shared'

export default function CustomersAdmin() {
  const { data: customers, isLoading, isError } = useQuery({ queryKey: ['admin-customers'], queryFn: listCustomers })
  const { q, setQ, filtered } = useSearch(customers, (c, s) =>
    [c.displayName, c.email, c.phone, c.id].some((v) => String(v ?? '').toLowerCase().includes(s)))
  const [openId, setOpenId] = useState<string | null>(null)

  return (
    <div>
      <PageTitle title="Customers" sub="Profiles from Firestore — credentials are never visible here." />
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name / email" className="mb-4 w-64" />
      {isLoading ? <Loading /> : isError ? <ErrorBox>Could not load customers — staff role required.</ErrorBox>
        : filtered.length === 0 ? <Empty>No customers.</Empty> : (
          <Table>
            <thead><tr><Th>Customer</Th><Th>Contact</Th><Th>Status</Th><Th>Joined</Th><Th /></tr></thead>
            <tbody>{filtered.map((c) => (
              <CustomerRow key={c.id} c={c} open={openId === c.id} onToggle={() => setOpenId(openId === c.id ? null : c.id)} />
            ))}</tbody>
          </Table>
        )}
    </div>
  )
}

function CustomerRow({ c, open, onToggle }: { c: Record<string, any>; open: boolean; onToggle: () => void }) {
  const { data: orders } = useQuery({
    queryKey: ['cust-orders', c.id], queryFn: () => customerOrders(c.id), enabled: open,
  })
  return (
    <>
      <tr className="cursor-pointer" onClick={onToggle}>
        <Td><span className="font-medium">{c.displayName ?? '—'}</span><p className="text-xs text-ink/45">{c.id}</p></Td>
        <Td>{c.email ?? '—'}{c.phone ? <p className="text-xs text-ink/45">{c.phone}</p> : null}</Td>
        <Td><Badge tone={c.accountStatus === 'active' || !c.accountStatus ? 'green' : 'red'}>{c.accountStatus ?? 'active'}</Badge></Td>
        <Td>{c.createdAt?.toDate?.().toLocaleDateString?.() ?? '—'}</Td>
        <Td>{open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</Td>
      </tr>
      {open && (
        <tr><Td colSpan={5} className="bg-beige/30">
          {!orders ? <p className="text-xs text-ink/50">Loading orders…</p>
            : orders.length === 0 ? <p className="text-xs text-ink/50">No orders.</p>
              : <ul className="space-y-1 text-xs">{orders.map((o) => (
                <li key={o.id} className="flex gap-4"><span className="font-medium">{o.orderCode}</span>
                  <span className="capitalize">{String(o.status).replace(/_/g, ' ')}</span>
                  <span>{o.totalCents != null ? formatPrice(o.totalCents / 100) : ''}</span>
                  <span>{o.placedAt?.toDate?.().toLocaleDateString?.() ?? ''}</span></li>
              ))}</ul>}
        </Td></tr>
      )}
    </>
  )
}
