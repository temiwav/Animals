// Profiles + addresses on Postgres. Privileged fields (role, accountStatus,
// emailVerified) are protected by a DB trigger — clients can only edit
// firstName/lastName/displayName/phone/photoURL.

import { supabase } from '@/lib/supabase'
import type { User } from '@supabase/supabase-js'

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

function db() {
  if (!supabase) throw new Error('Supabase is not configured')
  return supabase
}

const toProfile = (uid: string, r: Record<string, unknown>): UserProfile => ({
  uid,
  firstName: (r.firstName as string) ?? '',
  lastName: (r.lastName as string) ?? '',
  displayName: (r.displayName as string) ?? '',
  email: (r.email as string) ?? '',
  photoURL: (r.photoURL as string) ?? null,
  emailVerified: (r.emailVerified as boolean) ?? false,
  role: (r.role as CustomerRole) ?? 'customer',
  accountStatus: (r.accountStatus as AccountStatus) ?? 'active',
  phone: r.phone as string | undefined,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
  lastLoginAt: r.lastLoginAt,
})

/** Fetch the profile (created by DB trigger on signup); create if missing. */
export async function ensureUserProfile(
  user: User,
  names?: { firstName: string; lastName: string },
): Promise<UserProfile> {
  const { data } = await db().from('profiles').select('*').eq('id', user.id).maybeSingle()
  if (data) {
    // Trigger-created rows may lack names (they live in user_metadata) —
    // backfill the customer-editable fields once on first real session.
    const [firstName = '', ...rest] =
      ((user.user_metadata?.display_name as string) ?? '').split(' ').filter(Boolean)
    const want = { firstName: names?.firstName ?? firstName, lastName: names?.lastName ?? rest.join(' ') }
    const patch: Record<string, string> = {}
    if (!data.firstName && want.firstName) patch.firstName = want.firstName
    if (!data.lastName && want.lastName) patch.lastName = want.lastName
    if (!data.displayName && (want.firstName || want.lastName)) patch.displayName = `${want.firstName} ${want.lastName}`.trim()
    if (Object.keys(patch).length) {
      await db().from('profiles').update(patch).eq('id', user.id)
      Object.assign(data, patch)
    }
    return toProfile(user.id, data)
  }
  const [firstName = '', ...rest] =
    ((user.user_metadata?.display_name as string) ?? '').split(' ').filter(Boolean)
  const { data: created, error } = await db().from('profiles').insert({
    id: user.id,
    firstName: names?.firstName ?? firstName,
    lastName: names?.lastName ?? rest.join(' '),
    displayName: names ? `${names.firstName} ${names.lastName}`.trim() : (user.user_metadata?.display_name ?? ''),
    email: user.email ?? '',
    photoURL: (user.user_metadata?.avatar_url as string) ?? null,
    emailVerified: Boolean(user.email_confirmed_at),
    role: 'customer',
    accountStatus: 'active',
  }).select('*').single()
  if (error) throw error
  return toProfile(user.id, created)
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const { data } = await db().from('profiles').select('*').eq('id', uid).maybeSingle()
  return data ? toProfile(uid, data) : null
}

/** Customer-editable fields only — privileged columns blocked by trigger. */
export async function updateUserProfile(
  uid: string,
  patch: Partial<Pick<UserProfile, 'firstName' | 'lastName' | 'displayName' | 'phone' | 'photoURL'>>,
): Promise<void> {
  const { error } = await db().from('profiles').update(patch).eq('id', uid)
  if (error) throw error
}

export const markEmailVerified = async (_uid: string) => {} // managed by Supabase Auth + trigger

// --- Addresses ---
export async function listAddresses(uid: string): Promise<Address[]> {
  const { data } = await db().from('addresses').select('*').eq('userId', uid).order('label')
  return (data ?? []) as Address[]
}

export async function addAddress(uid: string, address: Omit<Address, 'id'>): Promise<string> {
  const id = crypto.randomUUID()
  const { error } = await db().from('addresses').insert({ id, userId: uid, ...address })
  if (error) throw error
  return id
}

export async function updateAddress(uid: string, id: string, address: Partial<Address>): Promise<void> {
  const { error } = await db().from('addresses').update(address).eq('id', id).eq('userId', uid)
  if (error) throw error
}

export async function deleteAddress(uid: string, id: string): Promise<void> {
  const { error } = await db().from('addresses').delete().eq('id', id).eq('userId', uid)
  if (error) throw error
}
