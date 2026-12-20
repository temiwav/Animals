// Supabase Auth — email/password + Google OAuth. OAuth credentials are
// configured in the Supabase dashboard (Authentication → Providers); no
// secrets ever appear in this file.

import { supabase } from '@/lib/supabase'
import type { User } from '@supabase/supabase-js'

export class AuthError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message)
    this.name = 'AuthError'
  }
}

/** Map Supabase auth errors to customer-friendly messages. */
export function friendlyAuthError(err: unknown): string {
  const msg = ((err as { message?: string })?.message ?? '').toLowerCase()
  const code = (err as { code?: string })?.code ?? ''
  if (code === 'email_exists' || msg.includes('already registered'))
    return 'An account with this email already exists. Try signing in.'
  if (msg.includes('invalid login credentials')) return 'Incorrect email or password.'
  if (msg.includes('invalid') && msg.includes('email')) return 'Please enter a valid email address.'
  if (msg.includes('password') && (msg.includes('weak') || msg.includes('at least') || msg.includes('short')))
    return 'Password is too weak — use at least 8 characters.'
  if (msg.includes('email not confirmed')) return 'Please confirm your email address first — check your inbox.'
  if (msg.includes('disabled')) return 'This account has been disabled. Please contact PawMart support.'
  if (msg.includes('rate limit') || msg.includes('too many'))
    return 'Too many attempts. Please wait a few minutes and try again.'
  if (msg.includes('network') || msg.includes('fetch')) return 'Network error. Check your connection and try again.'
  if (msg.includes('expired')) return 'This link has expired. Please request a new one.'
  return 'Something went wrong. Please try again.'
}

function ensureAuth() {
  if (!supabase) throw new AuthError('Supabase is not configured.', 'not-configured')
  return supabase
}

export async function registerWithEmail(email: string, password: string, displayName: string) {
  const { data, error } = await ensureAuth().auth.signUp({
    email, password,
    options: { data: { display_name: displayName } },
  })
  if (error) throw new AuthError(friendlyAuthError(error), error.code)
  return data
}

export async function loginWithEmail(email: string, password: string, remember: boolean) {
  void remember // Supabase persists sessions via its own storage (local); session-only not supported
  const { data, error } = await ensureAuth().auth.signInWithPassword({ email, password })
  if (error) throw new AuthError(friendlyAuthError(error), error.code)
  return data
}

/** Google OAuth — full-page redirect (Supabase manages callback → /). */
export async function loginWithGoogle(): Promise<null> {
  const { error } = await ensureAuth().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + '/', queryParams: { prompt: 'select_account' } },
  })
  if (error) throw new AuthError(friendlyAuthError(error), error.code)
  return null // browser navigates away
}

/** Kept for call-site compatibility — the SDK handles the callback itself. */
export const completeRedirectSignIn = async () => null

export async function logout(): Promise<void> {
  await ensureAuth().auth.signOut()
}

export async function sendResetEmail(email: string): Promise<void> {
  const { error } = await ensureAuth().auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + '/auth?mode=reset',
  })
  if (error) throw new AuthError(friendlyAuthError(error), error.code)
}

/** Resend the signup confirmation email. */
export async function resendVerificationEmail(user: User | null): Promise<void> {
  if (!user?.email) return
  const { error } = await ensureAuth().auth.resend({ type: 'signup', email: user.email })
  if (error) throw new AuthError(friendlyAuthError(error), error.code)
}

/** Set a new password while inside a PASSWORD_RECOVERY session. */
export async function confirmPasswordReset(newPassword: string): Promise<void> {
  const { error } = await ensureAuth().auth.updateUser({ password: newPassword })
  if (error) throw new AuthError(friendlyAuthError(error), error.code)
}

/** Refresh the user object (e.g. after clicking the verification link). */
export async function refreshUser(_user: User | null): Promise<void> {
  await ensureAuth().auth.refreshSession()
}
