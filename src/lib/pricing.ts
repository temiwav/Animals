// Pure pricing helpers — shared by UI and mirrored by trusted backend logic.
// Money is integer cents end-to-end.

export type DeliveryMethod = 'standard' | 'express' | 'pickup'

export interface DeliveryFees {
  standardFeeCents: number
  /** Express = standard × multiplier (approved rule: 2×). */
  expressMultiplier: number
  pickupFeeCents: number
}

export const DEFAULT_DELIVERY_FEES: DeliveryFees = {
  standardFeeCents: 4900,
  expressMultiplier: 2,
  pickupFeeCents: 0,
}

export function deliveryFeeCents(method: DeliveryMethod, fees: DeliveryFees = DEFAULT_DELIVERY_FEES): number {
  switch (method) {
    case 'express': return fees.standardFeeCents * fees.expressMultiplier
    case 'pickup': return fees.pickupFeeCents
    default: return fees.standardFeeCents
  }
}

/** Payment-on-Delivery split: commitment fee now, balance on arrival. */
export function podSplit(totalCents: number, commitmentPct: number): { commitmentCents: number; balanceCents: number } {
  const commitmentCents = Math.round((totalCents * commitmentPct) / 100)
  return { commitmentCents, balanceCents: totalCents - commitmentCents }
}

export const DELIVERY_ESTIMATES: Record<DeliveryMethod, string> = {
  standard: 'Estimated 3–7 days',
  express: 'Estimated 1–3 days',
  pickup: 'Ready ~6 hours after ordering',
}
