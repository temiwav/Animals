export function formatPrice(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount)
}

export function ageLabel(months: number): string {
  if (months < 12) return `${months} month${months === 1 ? '' : 's'}`
  const years = Math.floor(months / 12)
  const rem = months % 12
  return rem ? `${years}y ${rem}m` : `${years} year${years === 1 ? '' : 's'}`
}

/** Effective selling price (price already reflects any discount). */
export function effectivePrice(a: { price: number; originalPrice?: number }): number {
  return a.price
}

export function discountPct(a: { price: number; originalPrice?: number }): number | null {
  if (!a.originalPrice || a.originalPrice <= a.price) return null
  return Math.round((1 - a.price / a.originalPrice) * 100)
}
