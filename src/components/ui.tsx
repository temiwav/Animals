import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

// shadcn-style primitives (consistent with the Phase-0 stack choice).

type ButtonVariant = 'primary' | 'orange' | 'outline' | 'ghost' | 'dark'
const btnVariants: Record<ButtonVariant, string> = {
  primary: 'bg-green text-white hover:bg-green-deep',
  orange: 'bg-orange text-white hover:bg-orange-600',
  outline: 'border border-ink/15 bg-white text-ink hover:border-green hover:text-green',
  ghost: 'text-ink hover:bg-ink/5',
  dark: 'bg-ink text-white hover:bg-green-deep',
}

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'sm' | 'md' | 'lg' }
>(({ className, variant = 'primary', size = 'md', ...props }, ref) => (
  <button
    ref={ref}
    className={cn(
      'btn-pill disabled:pointer-events-none disabled:opacity-50',
      size === 'sm' && 'px-4 py-2 text-xs',
      size === 'lg' && 'px-8 py-3.5 text-base',
      btnVariants[variant],
      className,
    )}
    {...props}
  />
))
Button.displayName = 'Button'

export function Badge({
  children,
  tone = 'green',
  className,
}: {
  children: ReactNode
  tone?: 'green' | 'orange' | 'red' | 'neutral' | 'outline'
  className?: string
}) {
  const tones = {
    green: 'bg-green text-white',
    orange: 'bg-orange text-white',
    red: 'bg-red-600 text-white',
    neutral: 'bg-ink/70 text-white',
    outline: 'border border-ink/15 bg-white/90 text-ink',
  }
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide', tones[tone], className)}>
      {children}
    </span>
  )
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { error?: string }>(
  ({ className, error, ...props }, ref) => (
    <div>
      <input ref={ref} className={cn('input-field', error && 'border-red-500 focus:border-red-500 focus:ring-red-500/15', className)} {...props} />
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  ),
)
Input.displayName = 'Input'

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { error?: string }>(
  ({ className, error, children, ...props }, ref) => (
    <div>
      <select ref={ref} className={cn('input-field appearance-none pr-8', error && 'border-red-500', className)} {...props}>
        {children}
      </select>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  ),
)
Select.displayName = 'Select'

export function SectionHeading({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 className="font-display text-2xl font-semibold text-ink sm:text-3xl">{title}</h2>
        {sub && <p className="mt-1 text-sm text-ink/60">{sub}</p>}
      </div>
      {action}
    </div>
  )
}

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}
