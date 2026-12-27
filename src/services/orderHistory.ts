import { supabase } from '@/lib/supabase'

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

const wrapTs = (iso: string) => ({ seconds: Math.floor(new Date(iso).getTime() / 1000), toDate: () => new Date(iso) })
const mapOrder = (r: Record<string, unknown>): OrderSummary =>
  ({ ...r, placedAt: r.placedAt ? wrapTs(r.placedAt as string) : null }) as OrderSummary

/** List the signed-in customer's own orders (RLS constrains to auth.uid()). */
export async function listMyOrders(uid: string): Promise<OrderSummary[]> {
  if (!supabase) return []
  const { data } = await supabase.from('orders').select('*')
    .eq('customerId', uid).order('placedAt', { ascending: false })
  return (data ?? []).map(mapOrder)
}

/** Order detail incl. immutable item snapshots (owner or staff only, per RLS). */
export async function getMyOrder(uid: string, orderId: string): Promise<OrderSummary | null> {
  if (!supabase) return null
  const { data: o } = await supabase.from('orders').select('*').eq('id', orderId).maybeSingle()
  if (!o || o.customerId !== uid) return null
  const { data: items } = await supabase.from('order_items').select('*').eq('orderId', orderId)
  return { ...mapOrder(o), items: (items ?? []) as OrderItem[] }
}

export interface DeliveryInfo {
  id: string
  orderId: string
  status: string
  courierName?: string | null
  courierCompany?: string | null
  trackingRef?: string | null
  notes?: string | null
  updatedAt?: string
}

/** Customer-visible delivery record for their own order (RLS: customerId). */
export async function getMyDelivery(uid: string, orderId: string): Promise<DeliveryInfo | null> {
  if (!supabase) return null
  const { data } = await supabase.from('deliveries').select('*')
    .eq('orderId', orderId).eq('customerId', uid).order('updatedAt', { ascending: false }).limit(1).maybeSingle()
  return (data ?? null) as DeliveryInfo | null
}

export interface MyReview { id: string; animalId: string; rating: number; text: string | null; status: string }

/** Reviews the customer has already submitted (own rows, any status). */
export async function listMyReviews(uid: string): Promise<MyReview[]> {
  if (!supabase) return []
  const { data } = await supabase.from('reviews').select('id,"animalId",rating,text,status').eq('customerId', uid)
  return (data ?? []) as MyReview[]
}

/** Submit a review — RLS requires a verified purchase of the animal (migration 0015). */
export async function submitReview(uid: string, animalId: string, rating: number, text: string): Promise<void> {
  if (!supabase) throw new Error('Not configured')
  const { error } = await supabase.from('reviews').insert({
    id: crypto.randomUUID(), animalId, customerId: uid, rating, text: text.trim() || null,
  })
  if (error) throw error
}
