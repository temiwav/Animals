import { useQuery } from '@tanstack/react-query'
import { Package, Loader2 } from 'lucide-react'
import { Badge } from '@/components/ui'
import { useAuth } from '@/contexts/AuthContext'
import { listMyOrders } from '@/services/orderHistory'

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
      {isLoading && (
        <div className="mt-10 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-green" /></div>
      )}
      {isError && (
        <p className="mt-8 rounded-2xl bg-red-50 p-4 text-sm text-red-700">Could not load your orders. Please try again.</p>
      )}
      {orders && orders.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 p-10 text-center text-sm text-ink/55">
          No orders yet — checkout goes live in Phase 4.
        </div>
      )}
      <ul className="mt-8 space-y-4">
        {orders?.map((o) => (
          <li key={o.id} className="rounded-2xl border border-ink/10 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{o.orderCode ?? o.id}</p>
              <Badge tone="outline"><Package className="h-3 w-3" /> {o.status ?? 'processing'}</Badge>
            </div>
            <p className="mt-2 text-sm font-bold text-green">
              {o.totalCents != null ? `${o.currency ?? 'USD'} ${(o.totalCents / 100).toFixed(2)}` : ''}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
