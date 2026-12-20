import {
  doc, getDoc, setDoc, serverTimestamp,
  collection, addDoc, deleteDoc, updateDoc, getDocs, query, orderBy,
} from 'firebase/firestore'
import type { User } from 'firebase/auth'
import { db } from '@/lib/firebase/firestore'

export type AccountStatus = 'active' | 'suspended' | 'disabled'
export type CustomerRole = 'customer' | 'staff'

export interface UserProfile {
  uid: string
  firstName: string
  lastName: string
  displayName: string
  email: string
  photoURL: string | null
  emailVerified: boolean
  role: CustomerRole
  accountStatus: AccountStatus
  phone?: string
  createdAt?: unknown
  updatedAt?: unknown
  lastLoginAt?: unknown
}

export interface Address {
  id?: string
  label: string
  line1: string
  line2?: string
  city: string
  region?: string
  postalCode: string
  country: string
  phone?: string
  isDefault?: boolean
}

function requireDb() {
  if (!db) throw new Error('Firestore is not configured')
  return db
}

/** Create the customer profile on first sign-in; refresh lastLogin on later ones. */
export async function ensureUserProfile(
  user: User,
  names?: { firstName: string; lastName: string },
): Promise<UserProfile> {
  const d = requireDb()
  const ref = doc(d, 'users', user.uid)
  const snap = await getDoc(ref)
  if (snap.exists()) {
    await setDoc(ref, { emailVerified: user.emailVerified, lastLoginAt: serverTimestamp() }, { merge: true })
    return { uid: user.uid, ...snap.data() } as UserProfile
  }
  const [firstName = '', ...rest] = (user.displayName ?? '').split(' ').filter(Boolean)
  const profile: Omit<UserProfile, 'createdAt' | 'updatedAt' | 'lastLoginAt'> = {
    uid: user.uid,
    firstName: names?.firstName ?? firstName,
    lastName: names?.lastName ?? rest.join(' '),
    displayName: names ? `${names.firstName} ${names.lastName}`.trim() : (user.displayName ?? ''),
    email: user.email ?? '',
    photoURL: user.photoURL,
    emailVerified: user.emailVerified,
    role: 'customer',
    accountStatus: 'active',
  }
  await setDoc(ref, {
    ...profile,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastLoginAt: serverTimestamp(),
  })
  return profile as UserProfile
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(doc(requireDb(), 'users', uid))
  return snap.exists() ? ({ uid, ...snap.data() } as UserProfile) : null
}

/** Customer-editable fields only — role/accountStatus are server-managed. */
export async function updateUserProfile(
  uid: string,
  patch: Partial<Pick<UserProfile, 'firstName' | 'lastName' | 'displayName' | 'phone' | 'photoURL'>>,
): Promise<void> {
  await updateDoc(doc(requireDb(), 'users', uid), { ...patch, updatedAt: serverTimestamp() })
}

export async function markEmailVerified(uid: string): Promise<void> {
  await setDoc(doc(requireDb(), 'users', uid), { emailVerified: true, updatedAt: serverTimestamp() }, { merge: true })
}

// --- Addresses (users/{uid}/addresses) ---

export async function listAddresses(uid: string): Promise<Address[]> {
  const q = query(collection(requireDb(), 'users', uid, 'addresses'), orderBy('label'))
  const snap = await getDocs(q)
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Address)
}

export async function addAddress(uid: string, address: Omit<Address, 'id'>): Promise<string> {
  const ref = await addDoc(collection(requireDb(), 'users', uid, 'addresses'), {
    ...address, createdAt: serverTimestamp(),
  })
  return ref.id
}

export async function updateAddress(uid: string, id: string, address: Partial<Address>): Promise<void> {
  await updateDoc(doc(requireDb(), 'users', uid, 'addresses', id), address)
}

export async function deleteAddress(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(requireDb(), 'users', uid, 'addresses', id))
}
