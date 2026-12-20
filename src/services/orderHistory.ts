import { collection, getDocs, query, where, orderBy, doc, getDoc } from 'firebase/firestore'
import { db } from '@/lib/firebase/firestore'

export interface OrderItem {
  animalId?: string
  animalCode: string
  name: string
  finalPriceCents: number
}

export interface OrderSummary {
  id: string
  orderCode?: string
  status?: string
  totalCents?: number
  currency?: string
  deliveryMethod?: string
  paymentMethod?: string
  paymentStatus?: string
  podCommitmentCents?: number | null
  podBalanceCents?: number | null
  placedAt?: { toDate?: () => Date } | null
  items?: OrderItem[]
}

/** List the signed-in customer's own orders (query constrained to customerId — required by rules). */
export async function listMyOrders(uid: string): Promise<OrderSummary[]> {
  if (!db) return []
  const q = query(
    collection(db, 'orders'),
    where('customerId', '==', uid),
    orderBy('placedAt', 'desc'),
  )
  const snap = await getDocs(q)
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as OrderSummary)
}

/** Order detail incl. immutable item snapshots (owner or staff only, per rules). */
export async function getMyOrder(uid: string, orderId: string): Promise<OrderSummary | null> {
  if (!db) return null
  const snap = await getDoc(doc(db, 'orders', orderId))
  if (!snap.exists() || snap.data().customerId !== uid) return null
  const items = await getDocs(collection(db, 'orders', orderId, 'items'))
  return { id: snap.id, ...snap.data(), items: items.docs.map((d) => d.data() as OrderItem) } as OrderSummary
}
