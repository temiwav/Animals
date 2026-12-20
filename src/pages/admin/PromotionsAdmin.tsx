import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { listCoupons, saveCoupon, listDiscounts, saveDiscount } from '@/services/admin'
import { formatPrice } from '@/lib/format'
import { Button, Field, Input, Select, Badge } from '@/components/ui'
import { PageTitle, Card, Table, Th, Td, Loading, ErrorBox, Empty, Notice } from './shared'

export default function PromotionsAdmin() {
  const qc = useQueryClient()
  const { data: coupons, isLoading } = useQuery({ queryKey: ['admin-coupons'], queryFn: listCoupons })
  const { data: discounts } = useQuery({ queryKey: ['admin-discounts'], queryFn: listDiscounts })
  const [couponForm, setCouponForm] = useState<{ code: string; discountId: string } | null>(null)
  const [discForm, setDiscForm] = useState<{ id: string; name: string; type: string; value: string; minSpendCents: string; appliesTo: string; active: boolean } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const refresh = () => { qc.invalidateQueries({ queryKey: ['admin-coupons'] }); qc.invalidateQueries({ queryKey: ['admin-discounts'] }) }

  const saveCoupon_ = async () => {
    if (!couponForm?.code.trim() || !couponForm.discountId) { setErr('Code + discount required'); return }
    try {
      await saveCoupon(couponForm.code.toUpperCase(), { code: couponForm.code.toUpperCase(), discountId: couponForm.discountId, active: true })
      setNotice('Coupon saved.'); setCouponForm(null); refresh()
    } catch { setErr('Save failed — requires storeManager/superAdmin.') }
  }

  const saveDisc_ = async () => {
    if (!discForm?.name.trim() || !discForm.value) { setErr('Name + value required'); return }
    try {
      const id = discForm.id || 'disc-' + crypto.randomUUID().slice(0, 8)
      await saveDiscount(id, {
        name: discForm.name.trim(), type: discForm.type,
        value: discForm.type === 'percentage' ? Number(discForm.value) : Math.round(Number(discForm.value) * 100),
        minSpendCents: discForm.minSpendCents ? Math.round(Number(discForm.minSpendCents) * 100) : null,
        appliesTo: discForm.appliesTo, active: discForm.active, timesRedeemed: 0,
      })
      setNotice('Discount saved.'); setDiscForm(null); refresh()
    } catch { setErr('Save failed — requires storeManager/superAdmin.') }
  }

  const toggleCoupon = async (id: string, active: boolean) => { await saveCoupon(id, { active }); refresh() }
  const toggleDisc = async (id: string, active: boolean) => { await saveDiscount(id, { active }); refresh() }

  return (
    <div>
      <PageTitle title="Promotions & Coupons" sub="Discounts power the checkout coupon field — validated server-side." />
      <Notice msg={notice} />{err && <ErrorBox>{err}</ErrorBox>}
      {isLoading ? <Loading /> : (
        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Discounts</h2>
              <Button size="sm" variant="outline" onClick={() => setDiscForm({ id: '', name: '', type: 'percentage', value: '', minSpendCents: '', appliesTo: 'all', active: true })}><Plus className="h-4 w-4" /> Add</Button>
            </div>
            {!discounts?.length ? <Empty>No discounts.</Empty> : (
              <Table><thead><tr><Th>Name</Th><Th>Value</Th><Th>Status</Th><Th /></tr></thead>
                <tbody>{discounts.map((d) => (
                  <tr key={d.id}>
                    <Td className="font-medium">{d.name ?? d.id}</Td>
                    <Td>{d.type === 'percentage' ? `${d.value}%` : formatPrice((d.value ?? 0) / 100)}</Td>
                    <Td><Badge tone={d.active ? 'green' : 'neutral'}>{d.active ? 'active' : 'off'}</Badge></Td>
                    <Td><Button size="sm" variant="outline" onClick={() => toggleDisc(d.id, !d.active)}>{d.active ? 'Disable' : 'Enable'}</Button></Td>
                  </tr>))}</tbody></Table>
            )}
          </Card>
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Coupons</h2>
              <Button size="sm" variant="outline" onClick={() => setCouponForm({ code: '', discountId: discounts?.[0]?.id ?? '' })}><Plus className="h-4 w-4" /> Add</Button>
            </div>
            {!coupons?.length ? <Empty>No coupons.</Empty> : (
              <Table><thead><tr><Th>Code</Th><Th>Discount</Th><Th>Status</Th><Th /></tr></thead>
                <tbody>{coupons.map((c) => (
                  <tr key={c.id}>
                    <Td className="font-mono font-medium">{c.code ?? c.id}</Td>
                    <Td className="font-mono text-xs">{c.discountId}</Td>
                    <Td><Badge tone={c.active ? 'green' : 'neutral'}>{c.active ? 'active' : 'off'}</Badge></Td>
                    <Td><Button size="sm" variant="outline" onClick={() => toggleCoupon(c.id, !c.active)}>{c.active ? 'Disable' : 'Enable'}</Button></Td>
                  </tr>))}</tbody></Table>
            )}
          </Card>
        </div>
      )}

      {couponForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setCouponForm(null)} />
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-6">
            <h3 className="font-display text-lg font-semibold">New coupon</h3>
            <div className="mt-4 space-y-3">
              <Field label="Code"><Input value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })} placeholder="SAVE10" /></Field>
              <Field label="Linked discount"><Select value={couponForm.discountId} onChange={(e) => setCouponForm({ ...couponForm, discountId: e.target.value })}>
                <option value="">Select…</option>
                {discounts?.map((d) => <option key={d.id} value={d.id}>{d.name ?? d.id}</option>)}
              </Select></Field>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setCouponForm(null)}>Cancel</Button>
              <Button size="sm" onClick={saveCoupon_}>Save</Button>
            </div>
          </div>
        </div>
      )}

      {discForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setDiscForm(null)} />
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6">
            <h3 className="font-display text-lg font-semibold">New discount</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Name"><Input value={discForm.name} onChange={(e) => setDiscForm({ ...discForm, name: e.target.value })} /></Field>
              <Field label="Type"><Select value={discForm.type} onChange={(e) => setDiscForm({ ...discForm, type: e.target.value })}><option value="percentage">Percentage</option><option value="fixed">Fixed amount</option></Select></Field>
              <Field label={discForm.type === 'percentage' ? 'Value (%)' : 'Value (USD)'}><Input type="number" min="0" step="0.01" value={discForm.value} onChange={(e) => setDiscForm({ ...discForm, value: e.target.value })} /></Field>
              <Field label="Min spend (USD)"><Input type="number" min="0" step="0.01" value={discForm.minSpendCents} onChange={(e) => setDiscForm({ ...discForm, minSpendCents: e.target.value })} /></Field>
              <Field label="Applies to"><Select value={discForm.appliesTo} onChange={(e) => setDiscForm({ ...discForm, appliesTo: e.target.value })}><option value="all">All items</option><option value="code">Coupon only</option></Select></Field>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setDiscForm(null)}>Cancel</Button>
              <Button size="sm" onClick={saveDisc_}>Save</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
