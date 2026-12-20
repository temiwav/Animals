import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { listCustomers } from '@/services/admin'
import { callApi, ApiError } from '@/services/api'
import { STAFF_ROLES } from '@/contexts/AuthContext'
import { Button, Input, Badge } from '@/components/ui'
import { PageTitle, Table, Th, Td, Loading, ErrorBox, Empty, Notice, useSearch } from './shared'

export default function StaffAdmin() {
  const { data: users, isLoading, isError } = useQuery({ queryKey: ['admin-customers'], queryFn: listCustomers })
  const { q, setQ, filtered } = useSearch(users, (u, s) =>
    [u.displayName, u.email, u.id].some((v) => String(v ?? '').toLowerCase().includes(s)))
  const [editing, setEditing] = useState<{ uid: string; email?: string; roles: string[] } | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const save = async () => {
    if (!editing) return
    setBusy(true); setErr(null)
    try {
      await callApi('assignStaffRole', { uid: editing.uid, roles: editing.roles })
      setNotice(`Roles updated for ${editing.email ?? editing.uid} — takes effect on their next sign-in/token refresh.`)
      setEditing(null)
    } catch (e) {
      setErr((e as ApiError)?.status === 503 ? 'Role assignment requires the deployed Worker backend.' : (e as Error).message)
    } finally { setBusy(false) }
  }

  return (
    <div>
      <PageTitle title="Admin Users & Permissions" sub="Staff roles are custom claims — assigned here by superAdmin, enforced server-side." />
      <Notice msg={notice} />{err && <ErrorBox>{err}</ErrorBox>}
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search users" className="mb-4 w-64" />
      {isLoading ? <Loading /> : isError ? <ErrorBox>Could not load users.</ErrorBox> : filtered.length === 0 ? <Empty>No users.</Empty> : (
        <Table>
          <thead><tr><Th>User</Th><Th>Email</Th><Th>Profile role</Th><Th /></tr></thead>
          <tbody>{filtered.map((u) => (
            <tr key={u.id}>
              <Td className="font-medium">{u.displayName ?? '—'}</Td>
              <Td>{u.email ?? '—'}</Td>
              <Td><Badge tone={u.isStaff ? 'green' : 'neutral'}>{u.role ?? 'customer'}</Badge></Td>
              <Td><Button size="sm" variant="outline" onClick={() => setEditing({ uid: u.id, email: u.email, roles: [] })}>Assign roles</Button></Td>
            </tr>))}</tbody>
        </Table>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setEditing(null)} />
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-6">
            <h3 className="font-display text-lg font-semibold">Roles for {editing.email ?? editing.uid}</h3>
            <div className="mt-4 space-y-2 text-sm">
              {STAFF_ROLES.map((r) => (
                <label key={r} className="flex items-center gap-2">
                  <input type="checkbox" checked={editing.roles.includes(r)}
                    onChange={(e) => setEditing({ ...editing, roles: e.target.checked ? [...editing.roles, r] : editing.roles.filter((x) => x !== r) })} />
                  <code>{r}</code>
                </label>
              ))}
            </div>
            <p className="mt-3 text-xs text-ink/50">Unchecked roles are removed — the call replaces the user's claim set.</p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditing(null)}>Cancel</Button>
              <Button size="sm" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save roles'}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
