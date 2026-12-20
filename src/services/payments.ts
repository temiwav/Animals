import { callApi } from './api'

// Phase 5 — Bachs payments via the Worker API. The browser only ever receives
// a hosted checkout URL or a verified status — it can never mark an order paid.

export interface InitPaymentResult {
  checkoutUrl: string
  reference: string
  reused?: boolean
}

export interface PaymentTx {
  reference: string
  status: 'pending' | 'processing' | 'successful' | 'failed' | 'abandoned' | 'refunded' | 'partially_refunded'
  amountCents: number
  currency: string
  kind: 'full' | 'pod_commitment'
  checkoutId: string | null
  chargeId: string | null
  updatedAt: string | null
}

export interface VerifyPaymentResult extends PaymentTx {
  sessionStatus?: string
}

export interface OrderPaymentStatus {
  orderId: string
  orderCode: string
  paymentStatus: string
  orderStatus: string
  transactions: PaymentTx[]
}

export const paymentService = {
  /** Create/reuse a Bachs hosted checkout for an order. Redirect the customer to `checkoutUrl`. */
  initialize: (orderId: string) =>
    callApi<{ orderId: string }, InitPaymentResult>('initializePayment', { orderId }),

  /** Called from /payment/return — server-side verification, never trusts the redirect. */
  verify: (checkoutId: string) =>
    callApi<{ checkoutId: string }, VerifyPaymentResult>('verifyPayment', { checkoutId }),

  status: (orderId: string) =>
    callApi<{ orderId: string }, OrderPaymentStatus>('getPaymentStatus', { orderId }),
}
