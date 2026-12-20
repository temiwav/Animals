import { supabase } from '@/lib/supabase'
import { DEFAULT_DELIVERY_FEES, type DeliveryFees } from '@/lib/pricing'

export interface BusinessSettings {
  deliveryFees: DeliveryFees
  podCommitmentPct: number | null // null → owner hasn't configured
  announcementMessage?: string
}

/** Public business settings from business_settings; safe defaults when unreadable. */
export async function fetchBusinessSettings(): Promise<BusinessSettings> {
  const out: BusinessSettings = { deliveryFees: DEFAULT_DELIVERY_FEES, podCommitmentPct: null }
  if (!supabase) return out
  try {
    const { data } = await supabase
      .from('business_settings').select('id,data')
      .in('id', ['deliveryFees', 'podCommitmentPct', 'announcementMessage'])
    const rows = Object.fromEntries((data ?? []).map((r) => [r.id, r.data]))
    const fees = rows.deliveryFees
    if (fees) {
      out.deliveryFees = {
        standardFeeCents: fees.standardFeeCents ?? DEFAULT_DELIVERY_FEES.standardFeeCents,
        expressMultiplier: fees.expressMultiplier ?? DEFAULT_DELIVERY_FEES.expressMultiplier,
        pickupFeeCents: fees.pickupFeeCents ?? DEFAULT_DELIVERY_FEES.pickupFeeCents,
      }
    }
    if (typeof rows.podCommitmentPct?.value === 'number') out.podCommitmentPct = rows.podCommitmentPct.value
    if (typeof rows.announcementMessage?.value === 'string') out.announcementMessage = rows.announcementMessage.value
  } catch {
    // fall back to defaults — settings must never break checkout
  }
  return out
}
