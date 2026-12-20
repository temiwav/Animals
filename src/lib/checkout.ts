import { EMAIL_RE } from '@/lib/validation'
import type { DeliveryMethod } from '@/lib/pricing'

export interface CheckoutForm {
  name: string
  email: string
  phone: string
  recipient: string
  country: string
  region: string
  street: string
  city: string
  postal: string
  landmark: string
  instructions: string
  notes: string
  lat?: number
  lng?: number
}

export const EMPTY_CHECKOUT: CheckoutForm = {
  name: '', email: '', phone: '', recipient: '', country: '', region: '',
  street: '', city: '', postal: '', landmark: '', instructions: '', notes: '',
}

export const PHONE_RE = /^\+?[\d\s()-]{7,}$/

/** Validate checkout fields; delivery address is skipped for store pickup. */
export function validateCheckout(f: CheckoutForm, delivery: DeliveryMethod): Partial<Record<keyof CheckoutForm, string>> {
  const e: Partial<Record<keyof CheckoutForm, string>> = {}
  if (!f.name.trim()) e.name = 'Full name is required'
  if (!EMAIL_RE.test(f.email.trim())) e.email = 'Valid email required'
  if (!PHONE_RE.test(f.phone.trim())) e.phone = 'Valid phone required'
  if (delivery !== 'pickup') {
    if (!f.recipient.trim()) e.recipient = 'Recipient name required'
    if (!f.country) e.country = 'Select a country'
    if (!f.street.trim()) e.street = 'Street address required'
    if (!f.city.trim()) e.city = 'City / area required'
    if (!f.postal.trim()) e.postal = 'Postal code required'
  }
  return e
}
