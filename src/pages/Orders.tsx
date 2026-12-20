import { Package } from 'lucide-react'
import { Badge } from '@/components/ui'
import { AnimalImage } from '@/components/AnimalCard'
import { animals } from '@/data/animals'
import { formatPrice } from '@/lib/format'

export default function Orders() {
  const demo = [
    { code: 'PM-ORD-001', status: 'Demo — awaiting backend', animal: animals[0], total: animals[0].price + 149 },
  ]
  return (
    <div className="container-paw max-w-3xl py-10">
      <h1 className="font-display text-3xl font-semibold">Order history</h1>
      <p className="mt-1 text-sm text-ink/55">Demonstration — real orders arrive with checkout in Phase 4.</p>
      <ul className="mt-8 space-y-4">
        {demo.map((o) => (
          <li key={o.code} className="rounded-2xl border border-ink/10 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{o.code}</p>
              <Badge tone="outline"><Package className="h-3 w-3" /> {o.status}</Badge>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <div className="h-14 w-16 overflow-hidden rounded-lg bg-beige"><AnimalImage src={o.animal.images[0]} alt={o.animal.name} /></div>
              <div className="flex-1 text-sm"><p className="font-medium">{o.animal.name}</p><p className="text-ink/55">{o.animal.breedName}</p></div>
              <p className="font-bold text-green">{formatPrice(o.total)}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
