// Admin data layer — direct Firestore access governed by claim-gated rules
// (staff reads; superAdmin/storeManager writes). Sensitive operations
// (order status, deliveries, refunds, roles) still route through the Worker.

import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit as qLimit, getCountFromServer,
  serverTimestamp, type QueryConstraint, type DocumentData,
} from 'firebase/firestore'
import { db } from '@/lib/firebase/firestore'

const col = (name: string) => collection(db!, name)
const map = (d: DocumentData) => ({ id: d.id, ...d.data() })

async function list(name: string, constraints: QueryConstraint[] = [], max = 200) {
  const snap = await getDocs(query(col(name), ...constraints, qLimit(max)))
  return snap.docs.map(map)
}

export const countWhere = async (name: string, constraints: QueryConstraint[] = []) =>
  (await getCountFromServer(query(col(name), ...constraints))).data().count

// ------------------------------------------------------------- dashboard
export async function adminStats() {
  const [animals, dogs, cats, available, reserved, sold, unpublished,
    customers, orders, pendingOrders, deliveredOrders, transactions, paidTx] = await Promise.all([
    countWhere('animals'), countWhere('animals', [where('categorySlug', '==', 'dogs')]),
    countWhere('animals', [where('categorySlug', '==', 'cats')]),
    countWhere('animals', [where('status', '==', 'available')]),
    countWhere('animals', [where('status', '==', 'reserved')]),
    countWhere('animals', [where('status', '==', 'sold')]),
    countWhere('animals', [where('published', '==', false)]),
    countWhere('users'),
    countWhere('orders'),
    countWhere('orders', [where('status', '==', 'pending_payment')]),
    countWhere('orders', [where('status', '==', 'delivered')]),
    countWhere('transactions'),
    countWhere('transactions', [where('status', '==', 'successful')]),
  ])
  return { animals, dogs, cats, available, reserved, sold, unpublished, customers, orders, pendingOrders, deliveredOrders, transactions, paidTx }
}

/** Revenue from successful non-demo transactions (demo orders excluded). */
export async function revenueCents() {
  const txs = await list('transactions', [where('status', '==', 'successful')], 500)
  return txs
    .filter((t) => !String(t.orderCode ?? '').includes('DEMO'))
    .reduce((s, t) => s + (t.amountCents ?? 0), 0)
}

// -------------------------------------------------------------- animals
export const listAdminAnimals = (filters: QueryConstraint[] = []) =>
  list('animals', [orderBy('listedAt', 'desc'), ...filters], 300)

export const getAnimal = (id: string) => getDoc(doc(db!, 'animals', id)).then(map)

export const saveAnimal = async (id: string, data: Record<string, unknown>) => {
  await setDoc(doc(db!, 'animals', id), { ...data, updatedAt: serverTimestamp() }, { merge: true })
}
export const createAnimal = (data: Record<string, unknown>) => {
  const ref = doc(col('animals'))
  return setDoc(ref, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }).then(() => ref.id)
}
export const deleteAnimal = (id: string) => deleteDoc(doc(db!, 'animals', id))

// animal image metadata — animals/{id}/images subcollection
export const listAnimalImages = (animalId: string) =>
  list(`animals/${animalId}/images`, [orderBy('sortOrder', 'asc')])
export const saveAnimalImage = async (animalId: string, imageId: string, data: Record<string, unknown>) => {
  await setDoc(doc(db!, 'animals', animalId, 'images', imageId), { ...data, updatedAt: serverTimestamp() }, { merge: true })
  // Keep the flat primaryImage field used by the storefront catalogue in sync.
  if (data.primary === true) {
    await updateDoc(doc(db!, 'animals', animalId), { primaryImage: data.url, updatedAt: serverTimestamp() }).catch(() => {})
  }
}
export const deleteAnimalImage = (animalId: string, imageId: string) =>
  deleteDoc(doc(db!, 'animals', animalId, 'images', imageId))

// --------------------------------------------------------------- breeds
export const listAdminBreeds = () => list('breeds', [orderBy('name', 'asc')], 300)
export const saveBreed = (id: string, data: Record<string, unknown>) =>
  setDoc(doc(db!, 'breeds', id), { ...data, updatedAt: serverTimestamp() }, { merge: true })
export const deleteBreed = (id: string) => deleteDoc(doc(db!, 'breeds', id))
export const listAdminCategories = () => list('animalCategories', [], 50)
export const saveCategory = (id: string, data: Record<string, unknown>) =>
  setDoc(doc(db!, 'animalCategories', id), data, { merge: true })

// -------------------------------------------------------------- medical
export const listMedicalRecords = (animalId: string) =>
  list(`animals/${animalId}/medicalRecords`, [orderBy('examinedAt', 'desc')])
export const saveMedicalRecord = (animalId: string, recordId: string, data: Record<string, unknown>) =>
  setDoc(doc(db!, 'animals', animalId, 'medicalRecords', recordId), { ...data, updatedAt: serverTimestamp() }, { merge: true })
export const listMedicalDocuments = (animalId: string, recordId: string) =>
  list(`animals/${animalId}/medicalRecords/${recordId}/documents`, [orderBy('uploadedAt', 'desc')], 50)

// ------------------------------------------------------------- customers
export const listCustomers = () => list('users', [orderBy('createdAt', 'desc')], 300)
export const getCustomer = (uid: string) => getDoc(doc(db!, 'users', uid)).then(map)
export const customerOrders = (uid: string) =>
  list('orders', [where('customerId', '==', uid), orderBy('placedAt', 'desc')], 100)

// ---------------------------------------------------------------- orders
export const listAdminOrders = (constraints: QueryConstraint[] = []) =>
  list('orders', [orderBy('placedAt', 'desc'), ...constraints], 200)
export const orderItems = (orderId: string) => list(`orders/${orderId}/items`)
export const orderStatusHistory = (orderId: string) =>
  list(`orders/${orderId}/statusHistory`, [orderBy('at', 'desc')])

// -------------------------------------------------------------- payments
export const listTransactions = (constraints: QueryConstraint[] = []) =>
  list('transactions', [orderBy('createdAt', 'desc'), ...constraints], 300)

// ------------------------------------------------------------ deliveries
export const listDeliveries = () => list('deliveries', [orderBy('createdAt', 'desc')], 200)

// ------------------------------------------------------------ promotions
export const listCoupons = () => list('coupons', [], 200)
export const saveCoupon = (id: string, data: Record<string, unknown>) =>
  setDoc(doc(db!, 'coupons', id), data, { merge: true })
export const listDiscounts = () => list('discounts', [], 200)
export const saveDiscount = (id: string, data: Record<string, unknown>) =>
  setDoc(doc(db!, 'discounts', id), data, { merge: true })

// ---------------------------------------------------------------- reviews
export const listReviews = () => list('reviews', [orderBy('createdAt', 'desc')], 200)
export const moderateReview = (id: string, status: 'approved' | 'rejected') =>
  updateDoc(doc(db!, 'reviews', id), { status, moderatedAt: serverTimestamp() })

// --------------------------------------------------------------- settings
export const getSetting = (id: string) => getDoc(doc(db!, 'businessSettings', id)).then((d) => d.exists() ? d.data() : null)
export const saveSetting = (id: string, data: Record<string, unknown>) =>
  setDoc(doc(db!, 'businessSettings', id), { ...data, isPublic: true, updatedAt: serverTimestamp() }, { merge: true })

// -------------------------------------------------------------------- log
export const listAuditLogs = (max = 200) => list('auditLogs', [orderBy('at', 'desc'), qLimit(max)], max)
