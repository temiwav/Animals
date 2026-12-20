import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { listAdminCategories, saveCategory } from '@/services/admin'
import { Button, Badge } from '@/components/ui'
import { PageTitle, Table, Th, Td, Loading, ErrorBox, Empty, Notice } from './shared'

export default function CategoriesAdmin() {
  const qc = useQueryClient()
  const { data, isLoading, isError } = useQuery({ queryKey: ['admin-categories'], queryFn: listAdminCategories })
  const [notice, setNotice] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const toggle = async (id: string, active: boolean) => {
    try { await saveCategory(id, { active }); setNotice(`Category ${active ? 'activated' : 'deactivated'}.`); qc.invalidateQueries({ queryKey: ['admin-categories'] }) }
    catch { setErr('Update failed — requires storeManager/superAdmin.') }
  }

  return (
    <div>
      <PageTitle title="Categories" sub="Top-level animal groupings shown in storefront navigation." />
      <Notice msg={notice} />{err && <ErrorBox>{err}</ErrorBox>}
      {isLoading ? <Loading /> : isError ? <ErrorBox>Could not load categories.</ErrorBox> : !data?.length ? <Empty>No categories configured.</Empty> : (
        <Table>
          <thead><tr><Th>Name</Th><Th>Slug</Th><Th>Status</Th><Th /></tr></thead>
          <tbody>{data.map((c) => (
            <tr key={c.id}>
              <Td className="font-medium">{c.name ?? c.id}</Td>
              <Td>{c.slug ?? '—'}</Td>
              <Td><Badge tone={c.active ? 'green' : 'neutral'}>{c.active ? 'active' : 'inactive'}</Badge></Td>
              <Td><Button variant="outline" size="sm" onClick={() => toggle(c.id, !c.active)}>{c.active ? 'Deactivate' : 'Activate'}</Button></Td>
            </tr>
          ))}</tbody>
        </Table>
      )}
    </div>
  )
}
