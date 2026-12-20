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
