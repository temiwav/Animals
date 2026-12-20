import { describe, it, expect } from 'vitest'
import { ORDER_TRANSITIONS } from './admin.js'

describe('admin order transitions', () => {
  it('never allows payment-status bypass or backwards moves', () => {
    expect(ORDER_TRANSITIONS.pending_payment).toEqual(['cancelled'])
    expect(ORDER_TRANSITIONS.confirmed).toContain('processing')
    expect(ORDER_TRANSITIONS.shipped).toEqual(['delivered'])
    // Terminal states have no exits — staff cannot resurrect paid orders.
    expect(ORDER_TRANSITIONS.delivered).toBeUndefined()
    expect(ORDER_TRANSITIONS.cancelled).toBeUndefined()
    // No transition ever touches paymentStatus (fulfilment only).
    for (const targets of Object.values(ORDER_TRANSITIONS)) {
      expect(targets).not.toContain('paid')
    }
  })
})
