import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { auth } from '@/lib/firebase/auth'
import { isFirebaseConfigured } from '@/lib/firebase/config'
import { ensureUserProfile, markEmailVerified, type UserProfile } from '@/services/users'
import { completeRedirectSignIn } from '@/services/auth'

export const STAFF_ROLES = ['superAdmin', 'storeManager', 'veterinarian', 'orderManager', 'financeManager', 'deliveryManager', 'supportAgent'] as const
export type StaffRole = typeof STAFF_ROLES[number]

interface AuthState {
  user: User | null
  profile: UserProfile | null
  loading: boolean
  configured: boolean
  /** Custom claims decoded from the ID token (staff roles). */
  claims: Record<string, unknown>
  /** True when the user holds any staff role claim. */
  isStaff: boolean
  hasRole: (roles: StaffRole | StaffRole[]) => boolean
  /** Email/password users must verify before protected actions. */
  emailVerified: boolean
  needsVerification: boolean
  suspended: boolean
  refresh: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthState>({
  user: null,
  profile: null,
  loading: true,
  configured: false,
  claims: {},
  isStaff: false,
  hasRole: () => false,
  emailVerified: false,
  needsVerification: false,
  suspended: false,
  refresh: async () => {},
  refreshProfile: async () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [claims, setClaims] = useState<Record<string, unknown>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!auth) {
      setLoading(false)
      return
    }
    // Complete a Google redirect sign-in (popup fallback) if one is in flight.
    completeRedirectSignIn().catch(() => {})
    return onAuthStateChanged(auth, async (u) => {
      setUser(u)
      if (u) {
        try {
          const token = await u.getIdTokenResult()
          setClaims(token.claims as Record<string, unknown>)
        } catch {
          setClaims({})
        }
        try {
          const p = await ensureUserProfile(u)
          // Keep profile's emailVerified flag in sync with Firebase Auth.
          if (u.emailVerified && !p.emailVerified) {
            await markEmailVerified(u.uid)
            p.emailVerified = true
          }
          setProfile(p)
        } catch {
          setProfile(null)
        }
      } else {
        setProfile(null)
        setClaims({})
      }
      setLoading(false)
    })
  }, [])

  const refresh = async () => {
    if (!user) return
    await user.reload()
    if (user.emailVerified && profile && !profile.emailVerified) {
      await markEmailVerified(user.uid)
      setProfile({ ...profile, emailVerified: true })
    }
  }

  const refreshProfile = async () => {
    if (!user) return
    const p = await ensureUserProfile(user)
    setProfile(p)
  }

  const hasRole = (roles: StaffRole | StaffRole[]) =>
    (Array.isArray(roles) ? roles : [roles]).some((r) => claims[r] === true)

  const providerIds = user?.providerData.map((p) => p.providerId) ?? []
  const isPasswordUser = providerIds.includes('password')
  const emailVerified = Boolean(user?.emailVerified)
  // Google-verified users aren't forced through a second verification step.
  const needsVerification = Boolean(user) && isPasswordUser && !emailVerified

  const value: AuthState = {
    user,
    profile,
    loading,
    configured: isFirebaseConfigured,
    claims,
    isStaff: STAFF_ROLES.some((r) => claims[r] === true),
    hasRole,
    emailVerified,
    needsVerification,
    suspended: profile?.accountStatus === 'suspended' || profile?.accountStatus === 'disabled',
    refresh,
    refreshProfile,
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
