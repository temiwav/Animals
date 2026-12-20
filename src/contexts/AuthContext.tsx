import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import { ensureUserProfile, type UserProfile } from '@/services/users'

export const STAFF_ROLES = ['superAdmin', 'storeManager', 'veterinarian', 'orderManager', 'financeManager', 'deliveryManager', 'supportAgent'] as const
export type StaffRole = typeof STAFF_ROLES[number]

interface AuthState {
  user: User | null
  profile: UserProfile | null
  loading: boolean
  configured: boolean
  /** Staff roles from staff_roles (read-only, RLS-scoped to own rows). */
  claims: Record<string, unknown>
  /** True when the user holds any staff role. */
  isStaff: boolean
  hasRole: (roles: StaffRole | StaffRole[]) => boolean
  /** Email/password users must confirm before protected actions. */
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
    if (!supabase) {
      setLoading(false)
      return
    }
    const hydrate = async (u: User | null) => {
      setUser(u)
      if (u) {
        try {
          const { data: roles } = await supabase!
            .from('staff_roles').select('role').eq('user_id', u.id)
          setClaims(Object.fromEntries((roles ?? []).map((r) => [r.role, true])))
        } catch { setClaims({}) }
        try {
          setProfile(await ensureUserProfile(u))
        } catch { setProfile(null) }
      } else {
        setProfile(null)
        setClaims({})
      }
      setLoading(false)
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      // defer to avoid supabase-js lock reentrancy
      setTimeout(() => hydrate(session?.user ?? null), 0)
    })
    supabase.auth.getSession().then(({ data }) => hydrate(data.session?.user ?? null))
    return () => subscription.unsubscribe()
  }, [])

  const refresh = async () => {
    if (!supabase) return
    const { data } = await supabase.auth.getUser()
    if (data.user) setUser(data.user)
  }

  const refreshProfile = async () => {
    if (!user) return
    setProfile(await ensureUserProfile(user))
  }

  const hasRole = (roles: StaffRole | StaffRole[]) =>
    (Array.isArray(roles) ? roles : [roles]).some((r) => claims[r] === true)

  const providerIds = user?.app_metadata?.providers ?? user?.identities?.map((i) => i.provider) ?? []
  const isPasswordUser = providerIds.includes('email') || providerIds.includes('password')
  const emailVerified = Boolean(user?.email_confirmed_at)
  // Google-verified users aren't forced through a second verification step.
  const needsVerification = Boolean(user) && isPasswordUser && !emailVerified

  const value: AuthState = {
    user,
    profile,
    loading,
    configured: isSupabaseConfigured,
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
