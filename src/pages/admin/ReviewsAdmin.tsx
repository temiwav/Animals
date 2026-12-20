import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, X } from 'lucide-react'
import { listReviews, moderateReview } from '@/services/admin'
import { Button, Badge } from '@/components/ui'
import { PageTitle, Table, Th, Td, Loading, ErrorBox, Empty, Notice } from './shared'
import { useState } from 'react'

const TONE: Record<string, 'green' | 'orange' | 'red' | 'neutral' | 'outline'> = { approved: 'green', pending: 'orange', rejected: 'red' }

export default function ReviewsAdmin() {
  const qc = useQueryClient()
  const { data, isLoading, isError } = useQuery({ queryKey: ['admin-reviews'], queryFn: listReviews })
  const [notice, setNotice] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const moderate = async (id: string, status: 'approved' | 'rejected') => {
    try { await moderateReview(id, status); setNotice(`Review ${status}.`); qc.invalidateQueries({ queryKey: ['admin-reviews'] }) }
    catch { setErr('Moderation failed — staff role required.') }
  }

  return (
    <div>
      <PageTitle title="Reviews" sub="Customer review moderation." />
      <Notice msg={notice} />{err && <ErrorBox>{err}</ErrorBox>}
      {isLoading ? <Loading /> : isError ? <ErrorBox>Could not load reviews.</ErrorBox> : !data?.length ? <Empty>No reviews.</Empty> : (
        <Table>
          <thead><tr><Th>Review</Th><Th>Rating</Th><Th>Status</Th><Th>Date</Th><Th /></tr></thead>
          <tbody>{data.map((r) => (
            <tr key={r.id}>
              <Td className="max-w-md"><p className="font-medium">{r.title ?? '—'}</p><p className="line-clamp-2 text-xs text-ink/55">{r.body ?? ''}</p></Td>
              <Td>{r.rating != null ? `${r.rating}/5` : '—'}</Td>
              <Td><Badge tone={TONE[r.status] ?? 'outline'}>{r.status ?? 'pending'}</Badge></Td>
              <Td>{r.createdAt?.toDate?.().toLocaleDateString?.() ?? '—'}</Td>
              <Td><div className="flex gap-1.5">
                {r.status !== 'approved' && <Button size="sm" variant="outline" onClick={() => moderate(r.id, 'approved')}><Check className="h-4 w-4 text-green" /></Button>}
                {r.status !== 'rejected' && <Button size="sm" variant="outline" onClick={() => moderate(r.id, 'rejected')}><X className="h-4 w-4 text-red-600" /></Button>}
              </div></Td>
            </tr>))}</tbody>
        </Table>
      )}
    </div>
  )
}
