import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  reload,
  updateProfile,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  type User,
  type UserCredential,
} from 'firebase/auth'
import { auth } from '@/lib/firebase/auth'

const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })

export class AuthError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message)
    this.name = 'AuthError'
  }
}

/** Map Firebase auth error codes to customer-friendly messages. */
export function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? ''
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.'
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in.'
    case 'auth/weak-password':
      return 'Password is too weak — use at least 8 characters.'
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password.'
    case 'auth/user-not-found':
      return 'No account found with this email.'
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact PawMart support.'
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.'
    case 'auth/popup-closed-by-user':
      return 'The Google sign-in window was closed. Please try again.'
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow popups and try again.'
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled.'
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.'
    case 'auth/network-request-failed':
      return 'Network error. Check your connection and try again.'
    case 'auth/expired-action-code':
      return 'This link has expired. Please request a new one.'
    case 'auth/invalid-action-code':
      return 'This link is invalid or has already been used.'
    case 'auth/requires-recent-login':
      return 'For security, please sign in again before making this change.'
    default:
      return 'Something went wrong. Please try again.'
  }
}

function ensureAuth() {
  if (!auth) throw new AuthError('Firebase is not configured.', 'auth/not-configured')
  return auth
}

export async function registerWithEmail(email: string, password: string, displayName: string): Promise<UserCredential> {
  try {
    const cred = await createUserWithEmailAndPassword(ensureAuth(), email, password)
    await updateProfile(cred.user, { displayName })
    await sendEmailVerification(cred.user)
    return cred
  } catch (err) {
    throw new AuthError(friendlyAuthError(err), (err as { code?: string })?.code)
  }
}

export async function loginWithEmail(email: string, password: string, remember: boolean): Promise<UserCredential> {
  try {
    const a = ensureAuth()
    await setPersistence(a, remember ? browserLocalPersistence : browserSessionPersistence)
    return await signInWithEmailAndPassword(a, email, password)
  } catch (err) {
    throw new AuthError(friendlyAuthError(err), (err as { code?: string })?.code)
  }
}

/** Google sign-in via popup; falls back to redirect when popups are unavailable. */
export async function loginWithGoogle(): Promise<UserCredential | null> {
  const a = ensureAuth()
  try {
    return await signInWithPopup(a, googleProvider)
  } catch (err) {
    const code = (err as { code?: string })?.code
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(a, googleProvider)
      return null
    }
    throw new AuthError(friendlyAuthError(err), code)
  }
}

export async function completeRedirectSignIn(): Promise<UserCredential | null> {
  if (!auth) return null
  return getRedirectResult(auth)
}

export async function logout(): Promise<void> {
  await signOut(ensureAuth())
}

export async function sendResetEmail(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(ensureAuth(), email)
  } catch (err) {
    throw new AuthError(friendlyAuthError(err), (err as { code?: string })?.code)
  }
}

export async function resendVerificationEmail(user: User): Promise<void> {
  try {
    await sendEmailVerification(user)
  } catch (err) {
    throw new AuthError(friendlyAuthError(err), (err as { code?: string })?.code)
  }
}

/** Reload the user (e.g. after clicking the verification link). */
export async function refreshUser(user: User): Promise<void> {
  await reload(user)
}
