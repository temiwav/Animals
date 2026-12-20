import { callable } from '@/lib/firebase/functions'

// Order/reservation operations are callable Cloud Functions — the trusted
// backend performs Firestore transactions; the client never writes
// inventory or financial fields directly.

export interface CreateOrderRequest {
  animalIds: string[] // Firestore animal document ids
  deliveryMethod: 'standard' | 'express' | 'pickup'
  addressId?: string
  recipientName?: string
  email?: string
  phone?: string
  notes?: string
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
    callable<CreateOrderRequest, CreateOrderResponse>('createOrder')(req).then((r) => r.data),

  reserveAnimal: (animalId: string) =>
    callable<{ animalId: string }, { reservationId: string }>('reserveAnimal')({ animalId }).then((r) => r.data),

  releaseReservation: (reservationId: string) =>
    callable<{ reservationId: string }, void>('releaseReservation')({ reservationId }).then((r) => r.data),

  cancelOrder: (orderId: string) =>
    callable<{ orderId: string }, void>('cancelOrder')({ orderId }).then((r) => r.data),
}
