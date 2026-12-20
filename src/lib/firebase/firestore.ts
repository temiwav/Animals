import { getFirestore, connectFirestoreEmulator, type Firestore } from 'firebase/firestore'
import { firebaseApp } from './app'

export const db: Firestore | null = firebaseApp ? getFirestore(firebaseApp) : null

if (db && import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true') {
  connectFirestoreEmulator(db, 'localhost', 8080)
}
