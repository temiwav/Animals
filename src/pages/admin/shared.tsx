import { useState, type ReactNode } from 'react'
import { Loader2, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui'
import { cn } from '@/lib/utils'

export function PageTitle({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-semibold sm:text-3xl">{title}</h1>
        {sub && <p className="mt-1 text-sm text-ink/55">{sub}</p>}
      </div>
      {action}
    </div>
  )
}

export function StatCard({ label, value, tone = 'default', sub }: { label: string; value: ReactNode; tone?: 'default' | 'green' | 'orange' | 'red'; sub?: string }) {
  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-ink/50">{label}</p>
      <p className={cn('mt-1 text-2xl font-bold', tone === 'green' && 'text-green', tone === 'orange' && 'text-orange-600', tone === 'red' && 'text-red-600')}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink/45">{sub}</p>}
    </div>
  )
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('rounded-2xl border border-ink/10 bg-white p-5', className)}>{children}</div>
}

export function Loading() {
  return <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-green" /></div>
}

export function ErrorBox({ children }: { children: ReactNode }) {
  return <p className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{children}</p>
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-ink/20 py-10 text-center text-sm text-ink/55">{children}</div>
}

/** Simple accessible table wrapper — pass <thead>/<tbody> children. */
export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-ink/10 bg-white">
      <table className="w-full min-w-[640px] text-left text-sm">{children}</table>
    </div>
  )
}
export const Th = ({ children, className }: { children?: ReactNode; className?: string }) =>
  <th className={cn('border-b border-ink/10 bg-beige/50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-ink/55', className)}>{children}</th>
export const Td = ({ children, className, colSpan }: { children?: ReactNode; className?: string; colSpan?: number }) =>
  <td colSpan={colSpan} className={cn('border-b border-ink/5 px-4 py-3 align-middle', className)}>{children}</td>

export function ConfirmDialog({ open, title, body, confirmLabel = 'Confirm', danger, busy, onConfirm, onCancel }: {
  open: boolean; title: string; body: ReactNode; confirmLabel?: string; danger?: boolean; busy?: boolean;
  onConfirm: () => void; onCancel: () => void
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/40" onClick={busy ? undefined : onCancel} />
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h3 className="font-display text-lg font-semibold">{title}</h3>
        <div className="mt-2 text-sm text-ink/65">{body}</div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onCancel} disabled={busy}>Cancel</Button>
          <Button size="sm" onClick={onConfirm} disabled={busy}
            className={danger ? 'bg-red-600 hover:bg-red-700' : undefined}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}

export function Notice({ msg }: { msg: string | null }) {
  if (!msg) return null
  return <p className="mb-4 rounded-xl bg-green/10 p-3 text-sm text-green">{msg}</p>
}

/** Client-side search over an array of records. */
export function useSearch<T>(items: T[] | undefined, fn: (item: T, q: string) => boolean) {
  const [q, setQ] = useState('')
  const filtered = q.trim() ? (items ?? []).filter((i) => fn(i, q.trim().toLowerCase())) : items ?? []
  return { q, setQ, filtered }
}
