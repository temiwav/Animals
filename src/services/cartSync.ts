// Server-persisted cart/wishlist for signed-in customers — `user_lists` table
// scoped to auth.uid() by RLS.

import { supabase } from '@/lib/supabase'

type Kind = 'cart' | 'wishlist' | 'saved'

async function listIds(uid: string, kind: Kind): Promise<string[]> {
  if (!supabase) return []
  const { data } = await supabase.from('user_lists').select('animalId').eq('userId', uid).eq('kind', kind)
  return (data ?? []).map((r) => r.animalId as string)
}

export async function loadRemote(uid: string): Promise<{ cart: string[]; wishlist: string[]; saved: string[] }> {
  const [cart, wishlist, saved] = await Promise.all([
    listIds(uid, 'cart'), listIds(uid, 'wishlist'), listIds(uid, 'saved'),
  ])
  return { cart, wishlist, saved }
}

export async function setItem(uid: string, kind: Kind, animalId: string): Promise<void> {
  if (!supabase) return
  await supabase.from('user_lists').upsert({ userId: uid, kind, animalId }, { onConflict: 'userId,kind,animalId' })
}

export async function removeItem(uid: string, kind: Kind, animalId: string): Promise<void> {
  if (!supabase) return
  await supabase.from('user_lists').delete().eq('userId', uid).eq('kind', kind).eq('animalId', animalId)
}

/** Merge local ids into remote (used once on sign-in hydration). */
export async function mergeRemote(uid: string, kind: Kind, ids: string[]): Promise<void> {
  if (!supabase || ids.length === 0) return
  await supabase.from('user_lists').upsert(
    ids.map((animalId) => ({ userId: uid, kind, animalId })),
    { onConflict: 'userId,kind,animalId' },
  )
}
