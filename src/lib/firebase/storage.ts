import { getStorage, connectStorageEmulator, type FirebaseStorage } from 'firebase/storage'
import { firebaseApp } from './app'

export const storage: FirebaseStorage | null = firebaseApp ? getStorage(firebaseApp) : null

if (storage && import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true') {
  connectStorageEmulator(storage, 'localhost', 9199)
}
