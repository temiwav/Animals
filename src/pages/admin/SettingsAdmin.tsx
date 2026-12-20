import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { getSetting, saveSetting } from '@/services/admin'
import { Button, Field, Input } from '@/components/ui'
import { PageTitle, Card, Loading, ErrorBox, Notice } from './shared'

export default function SettingsAdmin() {
  const qc = useQueryClient()
  const { data: fees, isLoading } = useQuery({ queryKey: ['set-fees'], queryFn: () => getSetting('deliveryFees') })
  const { data: pod } = useQuery({ queryKey: ['set-pod'], queryFn: () => getSetting('podCommitmentPct') })
  const { data: store } = useQuery({ queryKey: ['set-store'], queryFn: () => getSetting('storeInfo') })
  const [form, setForm] = useState({ standard: '49', expressMult: '2', pickup: '0', pod: '20', name: '', email: '', phone: '', address: '' })
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    setForm((f) => ({
      ...f,
      standard: fees ? String((fees.standardFeeCents ?? 4900) / 100) : f.standard,
      expressMult: fees ? String(fees.expressMultiplier ?? 2) : f.expressMult,
      pickup: fees ? String((fees.pickupFeeCents ?? 0) / 100) : f.pickup,
      pod: pod?.value != null ? String(pod.value) : f.pod,
      name: store?.name ?? f.name, email: store?.email ?? f.email,
      phone: store?.phone ?? f.phone, address: store?.address ?? f.address,
    }))
  }, [fees, pod, store])

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const save = async () => {
    const podPct = Number(form.pod)
    if (!Number.isFinite(podPct) || podPct < 0 || podPct > 100) { setErr('POD percentage must be 0–100.'); return }
    setSaving(true); setErr(null)
    try {
      await Promise.all([
        saveSetting('deliveryFees', {
          standardFeeCents: Math.round(Number(form.standard) * 100),
          expressMultiplier: Number(form.expressMult),
          pickupFeeCents: Math.round(Number(form.pickup) * 100),
        }),
        saveSetting('podCommitmentPct', { value: podPct }),
        saveSetting('storeInfo', { name: form.name, email: form.email, phone: form.phone, address: form.address }),
      ])
      setNotice('Settings saved — live for checkout immediately.')
      qc.invalidateQueries()
    } catch { setErr('Save failed — requires superAdmin.') } finally { setSaving(false) }
  }

  if (isLoading) return <Loading />
  return (
    <div>
      <PageTitle title="Business Settings" sub="Safe storefront configuration — API keys and secrets never live here." />
      <Notice msg={notice} />{err && <ErrorBox>{err}</ErrorBox>}
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-semibold">Delivery fees (USD)</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Standard fee"><Input type="number" step="0.01" min="0" value={form.standard} onChange={set('standard')} /></Field>
            <Field label="Express multiplier"><Input type="number" step="0.1" min="1" value={form.expressMult} onChange={set('expressMult')} /></Field>
            <Field label="Pickup fee"><Input type="number" step="0.01" min="0" value={form.pickup} onChange={set('pickup')} /></Field>
          </div>
        </Card>
        <Card>
          <h2 className="mb-4 font-semibold">Payment on Delivery</h2>
          <Field label="Commitment percentage (0–100)"><Input type="number" min="0" max="100" value={form.pod} onChange={set('pod')} /></Field>
          <p className="mt-2 text-xs text-ink/50">Customers pay this share online via Bachs; the rest on delivery.</p>
        </Card>
        <Card>
          <h2 className="mb-4 font-semibold">Store contact</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Store name"><Input value={form.name} onChange={set('name')} /></Field>
            <Field label="Support email"><Input type="email" value={form.email} onChange={set('email')} /></Field>
            <Field label="Support phone"><Input value={form.phone} onChange={set('phone')} /></Field>
            <Field label="Store address"><Input value={form.address} onChange={set('address')} /></Field>
          </div>
        </Card>
      </div>
      <Button className="mt-5" onClick={save} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save settings</Button>
    </div>
  )
}
