import { collection, getDocs, query, where, orderBy } from 'firebase/firestore'
import { db } from '@/lib/firebase/firestore'

export interface OrderSummary {
  id: string
  orderCode?: string
  status?: string
  totalCents?: number
  currency?: string
  createdAt?: { toDate?: () => Date } | null
}

/** List the signed-in customer's own orders (query constrained to customerId — required by rules). */
export async function listMyOrders(uid: string): Promise<OrderSummary[]> {
  if (!db) return []
  const q = query(
    collection(db, 'orders'),
    where('customerId', '==', uid),
    orderBy('createdAt', 'desc'),
  )
  const snap = await getDocs(q)
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as OrderSummary)
}
