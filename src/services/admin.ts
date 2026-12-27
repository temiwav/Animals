// Admin data layer — Supabase Postgres via the anon client; RLS gates staff
// reads (is_staff) and admin writes (is_admin). Sensitive operations
// (order status, deliveries, refunds, roles) still route through the Worker.

import { supabase } from '@/lib/supabase'

/** Simple equality filter passed by pages: eq('status', 'sold'). */
export interface Filter { f: string; v: string | number | boolean }
export const eq = (f: string, v: Filter['v']): Filter => ({ f, v })

/** Timestamp columns come back as ISO strings; wrap them so legacy
 *  `value?.toDate?.()` and `value.seconds` call sites keep working. */
const TS_FIELDS = new Set([
  'createdAt', 'updatedAt', 'placedAt', 'listedAt', 'at', 'uploadedAt',
  'subscribedAt', 'verifiedAt', 'paidAt', 'moderatedAt', 'grantedAt',
  'lastLoginAt', 'releasedAt', 'dispatchedAt', 'deliveredAt', 'receivedAt',
  'expiresAt', 'cancelledAt',
])
const wrapTs = (iso: string) => ({ seconds: Math.floor(new Date(iso).getTime() / 1000), toDate: () => new Date(iso) })
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const map = (r: Record<string, unknown>): any =>
  Object.fromEntries(Object.entries(r).map(([k, v]) =>
    [k, typeof v === 'string' && TS_FIELDS.has(k) ? wrapTs(v) : v]))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function list(name: string, filters: Filter[] = [], max = 200, order?: [string, boolean]): Promise<any[]> {
  let q = supabase!.from(name).select('*')
  for (const { f, v } of filters) q = q.eq(f, v)
  if (order) q = q.order(order[0], { ascending: order[1] })
  const { data } = await q.limit(max)
  return (data ?? []).map(map)
}

export const countWhere = async (name: string, filters: Filter[] = []) => {
  let q = supabase!.from(name).select('id', { count: 'exact', head: true })
  for (const { f, v } of filters) q = q.eq(f, v)
  return (await q).count ?? 0
}

// ----------------------------------------------------- column whitelists
// PostgREST rejects writes containing keys that are not real columns — so
// every upsert is projected onto the schema first (with legacy key aliases
// remapped). Unknown keys are dropped instead of failing the whole write.
const COLS: Record<string, Set<string>> = {
  animals: new Set(['animalCode','name','categorySlug','categoryId','breedId','breedSlug','breedName','dateOfBirth','gender','weightKg','colour','size','characteristics','description','personality','temperament','feedingInfo','careRequirements','specialNeeds','priceCents','originalPriceCents','currency','status','published','featured','bestseller','isDemo','locationLabel','healthSummary','medicalVerificationStatus','microchipped','vaccinated','dewormed','primaryImage','breederInfo','acquisitionDate','internalNotes','listedAt','ageMonths','healthExamined','source']),
  animal_images: new Set(['animalId','url','alt','caption','sortOrder','primary','source','attribution','licence','storagePath','originalName','contentType','sizeBytes']),
  breeds: new Set(['slug','name','categorySlug','sizeClass','origin','description','care','temperament','imageUrl','active','breedData']),
  animalCategories: new Set(['slug','name','description','sortOrder','active']),
  medical_records: new Set(['animalId','recordType','examinedAt','providerId','providerName','vetName','vetRegNo','findings','diagnosis','treatment','medication','vaccineName','nextAppointment','internalNotes','status','verifiedBy','verifiedAt','rejectionReason','isDemo']),
  coupons: new Set(['code','discountId','active','expiresAt']),
  discounts: new Set(['name','type','value','minSpendCents','minItems','maxRedemptions','timesRedeemed','appliesTo','active']),
}
const ALIAS: Record<string, Record<string, string>> = {
  animals: { discountCents: 'originalPriceCents', adminNotes: 'internalNotes' },
  breeds: { careInfo: 'care', categoryId: 'categorySlug', breedCode: '_drop' },
}
const clean = (table: string, data: Record<string, unknown>) => {
  const cols = COLS[table]
  if (!cols) return data
  const alias = ALIAS[table] ?? {}
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(data)) {
    const key = alias[k] ?? k
    if (cols.has(key)) out[key] = v
  }
  return out
}

// ------------------------------------------------------------- dashboard
export async function adminStats() {
  const [animals, dogs, cats, available, reserved, sold, unpublished,
    customers, orders, pendingOrders, deliveredOrders, transactions, paidTx] = await Promise.all([
    countWhere('animals'), countWhere('animals', [eq('categorySlug', 'dogs')]),
    countWhere('animals', [eq('categorySlug', 'cats')]),
    countWhere('animals', [eq('status', 'available')]),
    countWhere('animals', [eq('status', 'reserved')]),
    countWhere('animals', [eq('status', 'sold')]),
    countWhere('animals', [eq('published', false)]),
    countWhere('profiles'),
    countWhere('orders'),
    countWhere('orders', [eq('status', 'pending_payment')]),
    countWhere('orders', [eq('status', 'delivered')]),
    countWhere('transactions'),
    countWhere('transactions', [eq('status', 'successful')]),
  ])
  return { animals, dogs, cats, available, reserved, sold, unpublished, customers, orders, pendingOrders, deliveredOrders, transactions, paidTx }
}

/** Revenue from successful non-demo transactions (demo orders excluded). */
export async function revenueCents() {
  const txs = await list('transactions', [eq('status', 'successful')], 500)
  return txs
    .filter((t) => !String(t.orderCode ?? '').includes('DEMO'))
    .reduce((s, t) => s + Number(t.amountCents ?? 0), 0)
}

// -------------------------------------------------------------- animals
export const listAdminAnimals = (filters: Filter[] = []) =>
  list('animals', filters, 300, ['listedAt', false])

export const getAnimal = async (id: string) => {
  const { data } = await supabase!.from('animals').select('*').eq('id', id).maybeSingle()
  return data ? map(data) : null
}

export const saveAnimal = async (id: string, data: Record<string, unknown>) => {
  const { error } = await supabase!.from('animals').update(clean('animals', data)).eq('id', id)
  if (error) throw error
}
export const createAnimal = async (data: Record<string, unknown>) => {
  const id = crypto.randomUUID().replace(/-/g, '').slice(0, 20)
  const { error } = await supabase!.from('animals').insert({ id, ...clean('animals', data) })
  if (error) throw error
  return id
}
export const deleteAnimal = async (id: string) => {
  const { error } = await supabase!.from('animals').delete().eq('id', id)
  if (error) throw error
}

// animal image metadata — animal_images table
export const listAnimalImages = (animalId: string) =>
  list('animal_images', [eq('animalId', animalId)], 50, ['sortOrder', true])
export const saveAnimalImage = async (animalId: string, imageId: string, data: Record<string, unknown>) => {
  const { error } = await supabase!.from('animal_images')
    .upsert({ id: imageId, ...clean('animal_images', { animalId, ...data }) })
  if (error) throw error
  // Keep the flat primaryImage field used by the storefront catalogue in sync.
  if (data.primary === true) {
    await supabase!.from('animals').update({ primaryImage: data.url }).eq('id', animalId)
  }
}
export const deleteAnimalImage = async (animalId: string, imageId: string) => {
  const { error } = await supabase!.from('animal_images').delete().eq('id', imageId).eq('animalId', animalId)
  if (error) throw error
}

// --------------------------------------------------------------- breeds
export const listAdminBreeds = () => list('breeds', [], 300, ['name', true])
export const saveBreed = async (id: string, data: Record<string, unknown>) => {
  const { error } = await supabase!.from('breeds').upsert({ id, ...clean('breeds', data) })
  if (error) throw error
}
export const deleteBreed = async (id: string) => {
  const { error } = await supabase!.from('breeds').delete().eq('id', id)
  if (error) throw error
}
export const listAdminCategories = () => list('animalCategories', [], 50)
export const saveCategory = async (id: string, data: Record<string, unknown>) => {
  const { error } = await supabase!.from('animalCategories').upsert({ id, ...clean('animalCategories', data) })
  if (error) throw error
}

// -------------------------------------------------------------- medical
export const listMedicalRecords = (animalId: string) =>
  list('medical_records', [eq('animalId', animalId)], 100, ['examinedAt', false])
export const saveMedicalRecord = async (animalId: string, recordId: string, data: Record<string, unknown>) => {
  const { error } = await supabase!.from('medical_records')
    .upsert({ id: recordId, ...clean('medical_records', { animalId, ...data }) })
  if (error) throw error
}
export const listMedicalDocuments = (_animalId: string, recordId: string) =>
  list('medical_documents', [eq('recordId', recordId)], 50, ['uploadedAt', false])

// ------------------------------------------------------------- customers
export const listCustomers = () => list('profiles', [], 300, ['createdAt', false])
export const getCustomer = async (uid: string) => {
  const { data } = await supabase!.from('profiles').select('*').eq('id', uid).maybeSingle()
  return data ? map(data) : null
}
export const customerOrders = (uid: string) =>
  list('orders', [eq('customerId', uid)], 100, ['placedAt', false])

// ---------------------------------------------------------------- orders
export const listAdminOrders = (filters: Filter[] = []) =>
  list('orders', filters, 200, ['placedAt', false])
export const orderItems = (orderId: string) => list('order_items', [eq('orderId', orderId)])
export const orderStatusHistory = (orderId: string) =>
  list('order_status_history', [eq('orderId', orderId)], 100, ['at', false])

// -------------------------------------------------------------- payments
export const listTransactions = (filters: Filter[] = []) =>
  list('transactions', filters, 300, ['createdAt', false])

// ------------------------------------------------------------ deliveries
export const listDeliveries = () => list('deliveries', [], 200, ['createdAt', false])

// ------------------------------------------------------------ promotions
export const listCoupons = () => list('coupons', [], 200)
export const saveCoupon = async (id: string, data: Record<string, unknown>) => {
  const { error } = await supabase!.from('coupons').upsert({ id, ...clean('coupons', data) })
  if (error) throw error
}
export const listDiscounts = () => list('discounts', [], 200)
export const saveDiscount = async (id: string, data: Record<string, unknown>) => {
  const { error } = await supabase!.from('discounts').upsert({ id, ...clean('discounts', data) })
  if (error) throw error
}

// ---------------------------------------------------------------- reviews
export const listReviews = () => list('reviews', [], 200, ['createdAt', false])
export const moderateReview = async (id: string, status: 'approved' | 'rejected') => {
  const { error } = await supabase!.from('reviews')
    .update({ status, moderatedAt: new Date().toISOString() }).eq('id', id)
  if (error) throw error
}

// --------------------------------------------------------------- settings
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const getSetting = async (id: string): Promise<any> => {
  const { data } = await supabase!.from('business_settings').select('data').eq('id', id).maybeSingle()
  return (data?.data as Record<string, unknown>) ?? null
}
export const saveSetting = async (id: string, data: Record<string, unknown>) => {
  const { error } = await supabase!.from('business_settings')
    .upsert({ id, data, isPublic: true, updatedAt: new Date().toISOString() })
  if (error) throw error
}

// -------------------------------------------------------------------- log
export const listAuditLogs = (max = 200) => list('audit_logs', [], max, ['at', false])
