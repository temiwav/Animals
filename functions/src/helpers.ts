import { getAuth } from 'firebase-admin/auth'
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore'
import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https'

export const db = () => getFirestore()
export { FieldValue, Timestamp }

export const STAFF_ROLES = [
  'superAdmin', 'storeManager', 'veterinarian',
  'orderManager', 'financeManager', 'deliveryManager',
] as const
export type StaffRole = (typeof STAFF_ROLES)[number]

export function requireAuth(req: CallableRequest): string {
  if (!req.auth?.uid) throw new HttpsError('unauthenticated', 'Sign in required.')
  return req.auth.uid
}

export function hasRole(req: CallableRequest, roles: StaffRole[]): boolean {
  const token = (req.auth?.token ?? {}) as Record<string, unknown>
  return roles.some((r) => token[r] === true)
}

export function requireRole(req: CallableRequest, roles: StaffRole[]): void {
  requireAuth(req)
  if (!hasRole(req, roles)) throw new HttpsError('permission-denied', 'Insufficient role.')
}

export function requireString(v: unknown, name: string): string {
  if (typeof v !== 'string' || !v.trim()) throw new HttpsError('invalid-argument', `${name} required`)
  return v.trim()
}

/** Custom-claim bootstrap: only superAdmin may grant staff roles. */
export async function setStaffClaims(uid: string, roles: StaffRole[]) {
  const auth = getAuth()
  const user = await auth.getUser(uid)
  const claims = { ...(user.customClaims ?? {}) }
  for (const r of STAFF_ROLES) claims[r] = roles.includes(r)
  await auth.setCustomUserClaims(uid, claims)
}

export async function audit(actorId: string | null, action: string, entity: string,
                            entityId: string, extra: Record<string, unknown> = {}) {
  await db().collection('auditLogs').add({
    actorId, action, entity, entityId, ...extra,
    createdAt: FieldValue.serverTimestamp(),
  })
}
