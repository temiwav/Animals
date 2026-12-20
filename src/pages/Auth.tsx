import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Mail, Phone, Info } from 'lucide-react'
import { Button, Field, Input, Badge } from '@/components/ui'
import { Logo } from '@/components/Logo'

function AuthShell({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <div className="container-paw flex justify-center py-14">
      <div className="w-full max-w-md">
        <div className="rounded-3xl border border-ink/10 bg-white p-8 shadow-card">
          <Logo className="justify-center" />
          <h1 className="font-display mt-5 text-center text-2xl font-semibold">{title}</h1>
          <p className="mt-1 text-center text-sm text-ink/55">{sub}</p>
          <Badge tone="outline" className="mx-auto mt-3 flex w-fit items-center gap-1 normal-case">
            <Info className="h-3 w-3" /> UI demo — Supabase Auth connects in Phase 3
          </Badge>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  )
}

function SocialRow() {
  const providers = [
    { name: 'Google', glyph: 'G', cls: 'text-[#4285F4]' },
    { name: 'Facebook', glyph: 'f', cls: 'text-[#1877F2]' },
    { name: 'Apple', glyph: '', cls: 'text-ink' },
  ]
  return (
    <>
      <div className="my-5 flex items-center gap-3 text-xs text-ink/40">
        <span className="h-px flex-1 bg-ink/10" /> or continue with <span className="h-px flex-1 bg-ink/10" />
      </div>
      <div className="grid grid-cols-3 gap-3">
        {providers.map((p) => (
          <button key={p.name} type="button" title={`${p.name} sign-in — Phase 3`}
            className="flex items-center justify-center gap-2 rounded-xl border border-ink/15 py-2.5 text-sm font-semibold hover:border-green">
            {p.name === 'Apple' ? (
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-ink"><path d="M17.05 12.54c-.03-2.89 2.36-4.27 2.47-4.34-1.35-1.97-3.44-2.24-4.18-2.27-1.78-.18-3.47 1.05-4.37 1.05-.9 0-2.29-1.02-3.77-1-1.94.03-3.72 1.13-4.72 2.86-2.01 3.49-.51 8.66 1.45 11.5.96 1.39 2.1 2.95 3.6 2.89 1.45-.06 2-.93 3.74-.93s2.25.93 3.78.9c1.56-.03 2.55-1.41 3.5-2.81 1.1-1.61 1.55-3.17 1.58-3.25-.04-.02-3.03-1.16-3.08-4.6ZM14.16 4.06c.8-.97 1.34-2.32 1.19-3.66-1.15.05-2.55.77-3.38 1.73-.74.86-1.4 2.23-1.22 3.55 1.28.1 2.59-.65 3.41-1.62Z"/></svg>
            ) : (
              <span className={`font-display text-lg font-bold ${p.cls}`}>{p.glyph}</span>
            )}
            {p.name}
          </button>
        ))}
      </div>
    </>
  )
}

export function Login() {
  const [mode, setMode] = useState<'email' | 'phone'>('email')
  return (
    <AuthShell title="Welcome back" sub="Sign in to your PawMart account">
      <div className="mb-5 grid grid-cols-2 gap-2 rounded-full bg-beige p-1 text-sm font-medium">
        <button onClick={() => setMode('email')} className={`rounded-full py-2 ${mode === 'email' ? 'bg-white shadow' : 'text-ink/60'}`}><Mail className="mr-1 inline h-4 w-4" />Email</button>
        <button onClick={() => setMode('phone')} className={`rounded-full py-2 ${mode === 'phone' ? 'bg-white shadow' : 'text-ink/60'}`}><Phone className="mr-1 inline h-4 w-4" />Phone OTP</button>
      </div>
      {mode === 'email' ? (
        <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
          <Field label="Email"><Input type="email" placeholder="you@example.com" /></Field>
          <Field label="Password"><Input type="password" placeholder="••••••••" /></Field>
          <div className="flex justify-end"><Link to="/forgot-password" className="text-sm text-green hover:underline">Forgot password?</Link></div>
          <Button className="w-full" size="lg">Sign in</Button>
        </form>
      ) : (
        <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
          <Field label="Phone number"><Input type="tel" placeholder="+1 555 000 0000" /></Field>
          <Button className="w-full" size="lg">Send code</Button>
          <Field label="One-time code"><Input inputMode="numeric" placeholder="••••••" maxLength={6} /></Field>
        </form>
      )}
      <SocialRow />
      <p className="mt-6 text-center text-sm text-ink/60">New to PawMart? <Link to="/register" className="font-semibold text-green hover:underline">Create account</Link></p>
    </AuthShell>
  )
}

export function Register() {
  return (
    <AuthShell title="Create your account" sub="Join PawMart to adopt your new companion">
      <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
        <Field label="Full name"><Input placeholder="Jane Doe" /></Field>
        <Field label="Email"><Input type="email" placeholder="you@example.com" /></Field>
        <Field label="Password"><Input type="password" placeholder="8+ characters" /></Field>
        <Button className="w-full" size="lg">Create account</Button>
      </form>
      <SocialRow />
      <p className="mt-6 text-center text-sm text-ink/60">Already have an account? <Link to="/login" className="font-semibold text-green hover:underline">Sign in</Link></p>
    </AuthShell>
  )
}

export function ForgotPassword() {
  const [sent, setSent] = useState(false)
  return (
    <AuthShell title="Reset your password" sub="We'll email you a secure reset link">
      {sent ? (
        <p className="rounded-2xl bg-green/5 p-4 text-center text-sm text-green">If that email exists, a reset link is on its way. (Demo)</p>
      ) : (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setSent(true) }}>
          <Field label="Email"><Input type="email" placeholder="you@example.com" /></Field>
          <Button className="w-full" size="lg">Send reset link</Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm"><Link to="/login" className="text-green hover:underline">← Back to sign in</Link></p>
    </AuthShell>
  )
}

export function ResetPassword() {
  return (
    <AuthShell title="Choose a new password" sub="Almost done">
      <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
        <Field label="New password"><Input type="password" /></Field>
        <Field label="Confirm password"><Input type="password" /></Field>
        <Button className="w-full" size="lg">Update password</Button>
      </form>
    </AuthShell>
  )
}

export function VerifyEmail() {
  return (
    <AuthShell title="Verify your email" sub="Check your inbox for a verification link">
      <p className="text-center text-sm text-ink/65">Didn't get it? Check spam, or resend below.</p>
      <Button className="mt-5 w-full" size="lg" variant="outline">Resend verification email</Button>
    </AuthShell>
  )
}
