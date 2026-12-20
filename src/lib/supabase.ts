import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** True when real Supabase credentials are configured. */
export const isSupabaseConfigured = Boolean(url && anonKey)

/**
 * Supabase client, or `null` when env vars are absent. Callers must branch on
 * `isSupabaseConfigured` and fall back to the clearly-labelled demo dataset —
 * never fake a successful backend call.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!)
  : null
