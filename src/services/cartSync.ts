import {
  collection, doc, getDocs, setDoc, deleteDoc, serverTimestamp, writeBatch,
} from 'firebase/firestore'
import { db } from '@/lib/firebase/firestore'

// Server-persisted cart/wishlist for signed-in customers. Document ids are
// animal codes; contents are isolated per user by Firestore rules.

type Kind = 'cart' | 'wishlist' | 'saved'

async function listIds(uid: string, kind: Kind): Promise<string[]> {
  if (!db) return []
  const snap = await getDocs(collection(db, 'users', uid, kind))
  return snap.docs.map((d) => (d.data().animalId as string) ?? d.id)
}

export async function loadRemote(uid: string): Promise<{ cart: string[]; wishlist: string[]; saved: string[] }> {
  const [cart, wishlist, saved] = await Promise.all([
    listIds(uid, 'cart'), listIds(uid, 'wishlist'), listIds(uid, 'saved'),
  ])
  return { cart, wishlist, saved }
}

export async function setItem(uid: string, kind: Kind, animalId: string): Promise<void> {
  if (!db) return
  await setDoc(doc(db, 'users', uid, kind, animalId), { animalId, addedAt: serverTimestamp() })
}

export async function removeItem(uid: string, kind: Kind, animalId: string): Promise<void> {
  if (!db) return
  await deleteDoc(doc(db, 'users', uid, kind, animalId))
}

/** Merge local ids into remote (used once on sign-in hydration). */
export async function mergeRemote(uid: string, kind: Kind, ids: string[]): Promise<void> {
  if (!db || ids.length === 0) return
  const batch = writeBatch(db)
  for (const id of ids) batch.set(doc(db, 'users', uid, kind, id), { animalId: id, addedAt: serverTimestamp() })
  await batch.commit()
}
