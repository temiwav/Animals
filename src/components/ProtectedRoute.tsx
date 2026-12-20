import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'

/**
 * Gate for customer-only routes. Preserves the attempted destination so the
 * login flow can return the customer where they intended to go.
 */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading, needsVerification, suspended } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="container-paw flex min-h-[40vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-green border-t-transparent" />
      </div>
    )
  }
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }
  if (suspended) {
    return (
      <div className="container-paw py-16 text-center">
        <h1 className="font-display text-2xl font-semibold">Account suspended</h1>
        <p className="mt-2 text-sm text-ink/60">
          This account is currently restricted. Please contact PawMart support for assistance.
        </p>
      </div>
    )
  }
  if (needsVerification) {
    return <Navigate to="/verify-email" state={{ from: location.pathname }} replace />
  }
  return <>{children}</>
}
