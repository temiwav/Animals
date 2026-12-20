import { initializeApp, type FirebaseApp } from 'firebase/app'
import { firebaseConfig, isFirebaseConfigured } from './config'

/** Initialized Firebase app, or null when env config is absent. */
export const firebaseApp: FirebaseApp | null = isFirebaseConfigured
  ? initializeApp(firebaseConfig as Record<string, string>)
  : null
