import { doc, getDoc } from 'firebase/firestore'
import { db } from '@/lib/firebase/firestore'
import { DEFAULT_DELIVERY_FEES, type DeliveryFees } from '@/lib/pricing'

export interface BusinessSettings {
  deliveryFees: DeliveryFees
  podCommitmentPct: number | null // null → owner hasn't configured
  announcementMessage?: string
}

/** Public business settings from Firestore; safe defaults when unreadable. */
export async function fetchBusinessSettings(): Promise<BusinessSettings> {
  const out: BusinessSettings = { deliveryFees: DEFAULT_DELIVERY_FEES, podCommitmentPct: null }
  if (!db) return out
  try {
    const [fees, pod, msg] = await Promise.all([
      getDoc(doc(db, 'businessSettings', 'deliveryFees')),
      getDoc(doc(db, 'businessSettings', 'podCommitmentPct')),
      getDoc(doc(db, 'businessSettings', 'announcementMessage')),
    ])
    if (fees.exists()) {
      const d = fees.data()
      out.deliveryFees = {
        standardFeeCents: d.standardFeeCents ?? DEFAULT_DELIVERY_FEES.standardFeeCents,
        expressMultiplier: d.expressMultiplier ?? DEFAULT_DELIVERY_FEES.expressMultiplier,
        pickupFeeCents: d.pickupFeeCents ?? DEFAULT_DELIVERY_FEES.pickupFeeCents,
      }
    }
    if (pod.exists() && typeof pod.data().value === 'number') out.podCommitmentPct = pod.data().value
    if (msg.exists() && typeof msg.data().value === 'string') out.announcementMessage = msg.data().value
  } catch {
    // fall back to defaults — settings are public-read but must never break checkout
  }
  return out
}
