/** Storefront display currencies. Base price unit is always USD. */
export const DISPLAY_CURRENCIES = ['USD', 'EUR', 'GBP'] as const
export type DisplayCurrency = (typeof DISPLAY_CURRENCIES)[number]

/**
 * Indicative USD→display exchange rates for customer convenience.
 * Not financial quotes — checkout always charges in USD.
 */
const FX_PER_USD: Record<DisplayCurrency, number> = { USD: 1, EUR: 0.86, GBP: 0.74 }

let displayCurrency: DisplayCurrency = 'USD'

export function getDisplayCurrency(): DisplayCurrency {
  return displayCurrency
}

export function setDisplayCurrency(code: string) {
  displayCurrency = (DISPLAY_CURRENCIES as readonly string[]).includes(code)
    ? (code as DisplayCurrency)
    : 'USD'
}

/**
 * Format a USD amount in the shopper's display currency.
 * Non-USD amounts are indicative conversions (≈ prefix).
 */
export function formatPrice(amountUsd: number, currency?: string): string {
  const code = (currency as DisplayCurrency) ?? displayCurrency
  const rate = FX_PER_USD[code] ?? 1
  const text = new Intl.NumberFormat('en-US', { style: 'currency', currency: code }).format(amountUsd * rate)
  return rate === 1 ? text : `≈ ${text}`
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
