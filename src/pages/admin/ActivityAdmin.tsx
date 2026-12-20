import { useQuery } from '@tanstack/react-query'
import { listAuditLogs } from '@/services/admin'
import { Input } from '@/components/ui'
import { PageTitle, Table, Th, Td, Loading, ErrorBox, Empty, useSearch } from './shared'

export default function ActivityAdmin() {
  const { data, isLoading, isError } = useQuery({ queryKey: ['admin-activity-all'], queryFn: () => listAuditLogs(300) })
  const { q, setQ, filtered } = useSearch(data, (l, s) =>
    [l.action, l.collection, l.docId, l.uid].some((v) => String(v ?? '').toLowerCase().includes(s)))

  return (
    <div>
      <PageTitle title="Activity Logs" sub="Immutable audit trail of trusted backend operations." />
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search action / collection / uid" className="mb-4 w-72" />
      {isLoading ? <Loading /> : isError ? <ErrorBox>Could not load logs — staff role required.</ErrorBox> : filtered.length === 0 ? <Empty>No logged activity.</Empty> : (
        <Table>
          <thead><tr><Th>Time</Th><Th>Action</Th><Th>Target</Th><Th>Actor</Th></tr></thead>
          <tbody>{filtered.map((l) => (
            <tr key={l.id}>
              <Td className="whitespace-nowrap text-xs">{l.at?.toDate?.().toLocaleString?.() ?? '—'}</Td>
              <Td className="font-mono text-xs">{l.action}</Td>
              <Td className="font-mono text-xs">{l.collection}/{l.docId}</Td>
              <Td className="font-mono text-xs">{String(l.uid ?? '').slice(0, 12)}</Td>
            </tr>))}</tbody>
        </Table>
      )}
    </div>
  )
}
