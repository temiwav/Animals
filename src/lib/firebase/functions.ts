import { getFunctions, connectFunctionsEmulator, httpsCallable, type Functions } from 'firebase/functions'
import { firebaseApp } from './app'

export const functions: Functions | null = firebaseApp ? getFunctions(firebaseApp) : null

if (functions && import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true') {
  connectFunctionsEmulator(functions, 'localhost', 5001)
}

/** Typed callable-function helper. Throws when functions aren't configured. */
export function callable<Req = unknown, Res = unknown>(name: string) {
  if (!functions) throw new Error('Firebase functions not configured')
  return httpsCallable<Req, Res>(functions, name)
}
