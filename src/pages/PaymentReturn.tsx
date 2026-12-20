import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, AlertCircle, Loader2, Clock } from 'lucide-react'
import { formatPrice } from '@/lib/format'
import { paymentService, type VerifyPaymentResult } from '@/services/payments'
import { ApiError } from '@/services/api'

// Landing page for the Bachs success redirect (?checkout_id=...). The redirect
// itself proves nothing — we call verifyPayment, which checks the session
// server-side and fulfils the order inside a Firestore transaction.
export default function PaymentReturn() {
  const [params] = useSearchParams()
  const checkoutId = params.get('checkout_id')
  const [state, setState] = useState<'verifying' | 'done' | 'error'>('verifying')
  const [result, setResult] = useState<VerifyPaymentResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!checkoutId) { setError('Missing checkout reference.'); setState('error'); return }
    let cancelled = false
    paymentService.verify(checkoutId)
      .then((r) => { if (!cancelled) { setResult(r); setState('done') } })
      .catch((e: ApiError) => {
        if (!cancelled) {
          setError(e.status === 401 ? 'Please sign in to view your payment result.'
            : e.status === 503 ? 'Payment verification service is not configured yet.'
            : e.message ?? 'Could not verify this payment.')
          setState('error')
        }
      })
    return () => { cancelled = true }
  }, [checkoutId])

  if (state === 'verifying') {
    return (
      <div className="container-paw max-w-xl py-20 text-center">
        <Loader2 className="mx-auto h-10 w-10 animate-spin text-green" />
        <h1 className="font-display mt-4 text-2xl font-semibold">Verifying your payment…</h1>
        <p className="mt-2 text-sm text-ink/55">Checking the transaction with Bachs — this only takes a moment.</p>
      </div>
    )
  }

  if (state === 'error') {
    return (
      <div className="container-paw max-w-xl py-20 text-center">
        <div className="rounded-3xl border border-ink/10 bg-white p-10">
          <AlertCircle className="mx-auto h-12 w-12 text-orange-600" />
          <h1 className="font-display mt-4 text-2xl font-semibold">We couldn't confirm this payment</h1>
          <p className="mt-3 text-sm text-ink/65">{error}</p>
          <p className="mt-2 text-xs text-ink/50">If you completed payment, it will still be confirmed automatically via webhook — check your orders shortly.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/orders" className="btn-pill bg-green text-white">View orders</Link>
            <Link to="/shop" className="btn-pill border border-ink/15">Back to shop</Link>
          </div>
        </div>
      </div>
    )
  }

  const ok = result?.status === 'successful'
  return (
    <div className="container-paw max-w-xl py-20 text-center">
      <div className="rounded-3xl border border-ink/10 bg-white p-10">
        {ok
          ? <CheckCircle2 className="mx-auto h-12 w-12 text-green" />
          : <Clock className="mx-auto h-12 w-12 text-orange-500" />}
        <h1 className="font-display mt-4 text-3xl font-semibold">
          {ok ? 'Payment confirmed' : 'Payment not completed'}
        </h1>
        <p className="mt-3 text-sm text-ink/65">
          {ok
            ? <>Verified with Bachs — <b>{formatPrice((result!.amountCents) / 100)} {result!.currency}</b>
                {result!.kind === 'pod_commitment' ? ' received as your delivery commitment' : ' received'}.</>
            : 'No charge was confirmed for this checkout session. You can try again from your orders page.'}
        </p>
        {result && <p className="mt-2 text-xs text-ink/45">Reference: {result.reference}</p>}
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/orders" className="btn-pill bg-green text-white">View order</Link>
          <Link to="/shop" className="btn-pill border border-ink/15">Back to shop</Link>
        </div>
      </div>
    </div>
  )
}
