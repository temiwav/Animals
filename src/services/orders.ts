import { callApi } from '@/services/api'

// Order/reservation operations go to the trusted API Worker — the backend
// performs Firestore transactions; the client never writes inventory or
// financial fields directly.

export interface DeliveryAddressInput {
  recipient: string
  country: string
  region?: string
  street: string
  city: string
  postal: string
  landmark?: string
  instructions?: string
  lat?: number
  lng?: number
}

export interface CreateOrderRequest {
  animalIds: string[] // Firestore animal document ids
  deliveryMethod: 'standard' | 'express' | 'pickup'
  addressId?: string
  deliveryAddress?: DeliveryAddressInput
  recipientName?: string
  email?: string
  phone?: string
  notes?: string
  couponCode?: string
  paymentMethod: 'bachs' | 'pod'
  idempotencyKey?: string
}

export interface CreateOrderResponse {
  orderId: string
  orderCode: string
  subtotalCents: number
  discountCents: number
  deliveryFeeCents: number
  totalCents: number
}

export const orderService = {
  createOrder: (req: CreateOrderRequest) =>
    callApi<CreateOrderRequest, CreateOrderResponse>('createOrder', req),

  reserveAnimal: (animalId: string) =>
    callApi<{ animalId: string }, { reservationId: string; expiresAt: string }>('reserveAnimal', { animalId }),

  releaseReservation: (reservationId: string) =>
    callApi<{ reservationId: string }, { ok: boolean }>('releaseReservation', { reservationId }),

  cancelOrder: (orderId: string) =>
    callApi<{ orderId: string }, { ok: boolean }>('cancelOrder', { orderId }),

  calculateDiscount: (couponCode: string, subtotalCents: number) =>
    callApi<{ couponCode: string; subtotalCents: number }, { discountCents: number; discountId: string }>(
      'calculateDiscount', { couponCode, subtotalCents }),
}
