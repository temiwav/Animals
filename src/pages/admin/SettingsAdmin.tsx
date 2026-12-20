import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { getSetting, saveSetting } from '@/services/admin'
import { uploadBrandImage } from '@/services/images'
import { isApiConfigured } from '@/services/api'
import { Button, Field, Input } from '@/components/ui'
import { PageTitle, Card, Loading, ErrorBox, Notice } from './shared'

export default function SettingsAdmin() {
  const qc = useQueryClient()
  const { data: fees, isLoading } = useQuery({ queryKey: ['set-fees'], queryFn: () => getSetting('deliveryFees') })
  const { data: pod } = useQuery({ queryKey: ['set-pod'], queryFn: () => getSetting('podCommitmentPct') })
  const { data: store } = useQuery({ queryKey: ['set-store'], queryFn: () => getSetting('storeInfo') })
  const { data: tax } = useQuery({ queryKey: ['set-tax'], queryFn: () => getSetting('taxSettings') })
  const { data: oset } = useQuery({ queryKey: ['set-oset'], queryFn: () => getSetting('orderSettings') })
  const [logoUrl, setLogoUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [form, setForm] = useState({ standard: '49', expressMult: '2', pickup: '0', pod: '20', name: '', email: '', phone: '', address: '',
    taxEnabled: false, taxRate: '', taxLabel: 'VAT', reservationMinutes: '60', cancelWindow: '24', cancelPolicy: '' })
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
      taxEnabled: tax?.enabled ?? f.taxEnabled, taxRate: tax?.ratePct != null ? String(tax.ratePct) : f.taxRate,
      taxLabel: tax?.label ?? f.taxLabel,
      reservationMinutes: oset?.reservationMinutes != null ? String(oset.reservationMinutes) : f.reservationMinutes,
      cancelWindow: oset?.cancellationWindowHours != null ? String(oset.cancellationWindowHours) : f.cancelWindow,
      cancelPolicy: oset?.cancellationPolicy ?? f.cancelPolicy,
    }))
    if (store?.logoUrl) setLogoUrl(store.logoUrl)
  }, [fees, pod, store, tax, oset])

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const save = async () => {
    const podPct = Number(form.pod)
    if (!Number.isFinite(podPct) || podPct < 0 || podPct > 100) { setErr('POD percentage must be 0–100.'); return }
    const taxPct = Number(form.taxRate || 0)
    if (form.taxEnabled && (!Number.isFinite(taxPct) || taxPct <= 0 || taxPct > 100)) { setErr('Tax rate must be 0–100%.'); return }
    const resMin = Number(form.reservationMinutes)
    if (!Number.isInteger(resMin) || resMin < 5 || resMin > 1440) { setErr('Reservation window must be 5–1440 minutes.'); return }
    setSaving(true); setErr(null)
    try {
      await Promise.all([
        saveSetting('deliveryFees', {
          standardFeeCents: Math.round(Number(form.standard) * 100),
          expressMultiplier: Number(form.expressMult),
          pickupFeeCents: Math.round(Number(form.pickup) * 100),
        }),
        saveSetting('podCommitmentPct', { value: podPct }),
        saveSetting('storeInfo', { name: form.name, email: form.email, phone: form.phone, address: form.address, logoUrl }),
        saveSetting('taxSettings', { enabled: form.taxEnabled, ratePct: taxPct, label: form.taxLabel }),
        saveSetting('orderSettings', {
          reservationMinutes: resMin,
          cancellationWindowHours: Number(form.cancelWindow || 24),
          cancellationPolicy: form.cancelPolicy,
        }),
      ])
      setNotice('Settings saved — live for checkout immediately.')
      qc.invalidateQueries()
    } catch { setErr('Save failed — requires superAdmin.') } finally { setSaving(false) }
  }

  const pickLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true); setErr(null)
    try { const u = await uploadBrandImage(file); setLogoUrl(u.url); setNotice('Logo uploaded — remember to Save settings.') }
    catch (x) { setErr((x as Error).message) } finally { setUploading(false) }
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
          <div className="mt-4">
            <p className="mb-1 text-xs font-medium text-ink/60">Store logo</p>
            <div className="flex items-center gap-3">
              {logoUrl && <img src={logoUrl} alt="Store logo" className="h-10 w-auto rounded-lg border border-ink/10" />}
              <label className={`cursor-pointer rounded-xl border border-ink/15 px-3 py-1.5 text-sm ${!isApiConfigured || uploading ? 'pointer-events-none opacity-50' : ''}`}>
                {uploading ? 'Uploading…' : 'Upload logo'}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pickLogo} />
              </label>
            </div>
            {!isApiConfigured && <p className="mt-1 text-[11px] text-ink/45">Requires the deployed Worker (signed upload).</p>}
          </div>
        </Card>
        <Card>
          <h2 className="mb-4 font-semibold">Tax</h2>
          <label className="mb-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.taxEnabled} onChange={(e) => setForm((f) => ({ ...f, taxEnabled: e.target.checked }))} />
            Enable tax on orders
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Rate (%)"><Input type="number" step="0.01" min="0" max="100" value={form.taxRate} onChange={set('taxRate')} disabled={!form.taxEnabled} /></Field>
            <Field label="Label (e.g. VAT, GST)"><Input value={form.taxLabel} onChange={set('taxLabel')} disabled={!form.taxEnabled} /></Field>
          </div>
          <p className="mt-2 text-xs text-ink/50">Applied server-side in rpc_create_order on the discounted merchandise amount — never a client-supplied rate.</p>
        </Card>
        <Card>
          <h2 className="mb-4 font-semibold">Orders & cancellations</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Reservation window (minutes)"><Input type="number" min="5" max="1440" value={form.reservationMinutes} onChange={set('reservationMinutes')} /></Field>
            <Field label="Free-cancellation window (hours)"><Input type="number" min="0" value={form.cancelWindow} onChange={set('cancelWindow')} /></Field>
          </div>
          <Field label="Cancellation policy (customer-visible)">
            <textarea className="mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm" rows={3} value={form.cancelPolicy} onChange={(e) => setForm((f) => ({ ...f, cancelPolicy: e.target.value }))} />
          </Field>
        </Card>
      </div>
      <Button className="mt-5" onClick={save} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save settings</Button>
    </div>
  )
}
