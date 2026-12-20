import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

export function PawIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="currentColor" aria-hidden>
      <ellipse cx="14" cy="15" rx="5" ry="7" transform="rotate(-18 14 15)" />
      <ellipse cx="24" cy="11" rx="5" ry="7" />
      <ellipse cx="34" cy="15" rx="5" ry="7" transform="rotate(18 34 15)" />
      <ellipse cx="40" cy="25" rx="4.5" ry="6" transform="rotate(38 40 25)" />
      <path d="M24 22c-6 0-11 4.5-11 10 0 4 2.8 6.5 6 6.5 2 0 3.4-1 5-1s3 1 5 1c3.2 0 6-2.5 6-6.5 0-5.5-5-10-11-10Z" />
    </svg>
  )
}

export function Logo({ light, className }: { light?: boolean; className?: string }) {
  return (
    <Link to="/" className={cn('flex items-center gap-2', className)} aria-label="PawMart home">
      <PawIcon className="h-8 w-8 text-orange" />
      <span className={cn('font-display text-2xl font-bold tracking-tight', light ? 'text-white' : 'text-ink')}>
        Paw<span className="text-green">Mart</span>
      </span>
    </Link>
  )
}
