import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth'
import { firebaseApp } from './app'

export const auth: Auth | null = firebaseApp ? getAuth(firebaseApp) : null

if (auth && import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true') {
  connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true })
}
