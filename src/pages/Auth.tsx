import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, Loader2, CheckCircle2, AlertCircle } from 'lucide-react'
import { Button, Field, Input } from '@/components/ui'
import { Logo } from '@/components/Logo'
import { useAuth } from '@/contexts/AuthContext'
import {
  loginWithEmail, loginWithGoogle, registerWithEmail,
  sendResetEmail, resendVerificationEmail,
  AuthError,
} from '@/services/auth'
import { ensureUserProfile } from '@/services/users'
import { validateEmail, validateRegistration } from '@/lib/validation'
import { confirmPasswordReset, friendlyAuthError } from '@/services/auth'

function AuthShell({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <div className="container-paw flex justify-center py-14">
      <div className="w-full max-w-md">
        <div className="rounded-3xl border border-ink/10 bg-white p-8 shadow-card">
          <Logo className="justify-center" />
          <h1 className="font-display mt-5 text-center text-2xl font-semibold">{title}</h1>
          <p className="mt-1 text-center text-sm text-ink/55">{sub}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  )
}

function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p className="mb-4 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {message}
    </p>
  )
}

function GoogleButton({ onError, label }: { onError: (m: string) => void; label: string }) {
  const [busy, setBusy] = useState(false)
  const { configured } = useAuth()

  const go = async () => {
    setBusy(true)
    onError('')
    try {
      await loginWithGoogle() // full-page redirect — profile is ensured on return
      return
    } catch (err) {
      onError(err instanceof AuthError ? err.message : 'Google sign-in failed. Please try again.')
      setBusy(false)
    }
  }

  return (
    <>
      <div className="my-5 flex items-center gap-3 text-xs text-ink/40">
        <span className="h-px flex-1 bg-ink/10" /> or continue with <span className="h-px flex-1 bg-ink/10" />
      </div>
      <button type="button" onClick={go} disabled={busy || !configured}
        className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-ink/15 py-3 text-sm font-semibold hover:border-green disabled:opacity-50">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : (
          <svg viewBox="0 0 24 24" className="h-4 w-4"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"/><path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84Z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"/></svg>
        )}
        {label}
      </button>
    </>
  )
}

export function Login() {
  const { configured } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string })?.from ?? '/account'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [showPw, setShowPw] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrs, setFieldErrs] = useState<{ email?: string; password?: string }>({})

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const errs: typeof fieldErrs = {}
    const em = validateEmail(email)
    if (em) errs.email = em
    if (!password) errs.password = 'Password is required.'
    setFieldErrs(errs)
    if (Object.keys(errs).length) return
    setBusy(true); setError(null)
    try {
      const cred = await loginWithEmail(email.trim(), password, remember)
      const isPasswordUser = (cred.user.app_metadata?.providers ?? []).includes('email')
      navigate(!cred.user.email_confirmed_at && isPasswordUser ? '/verify-email' : from, {
        replace: true, state: { from },
      })
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'Sign-in failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Welcome back" sub="Sign in to your PawMart account">
      {!configured && (
        <p className="mb-4 rounded-xl bg-beige p-3 text-xs text-ink/60">
          Firebase is not configured in this environment — sign-in is disabled.
        </p>
      )}
      <ErrorBox message={error} />
      <form className="space-y-4" onSubmit={submit} noValidate>
        <Field label="Email" error={fieldErrs.email}>
          <Input type="email" autoComplete="email" placeholder="you@example.com" value={email}
            onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" error={fieldErrs.password}>
          <div className="relative">
            <Input type={showPw ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••"
              value={password} onChange={(e) => setPassword(e.target.value)} className="pr-11" />
            <button type="button" onClick={() => setShowPw(!showPw)} aria-label="Toggle password visibility"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-ink/40 hover:text-ink">
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm text-ink/70">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
              className="h-4 w-4 rounded accent-[#064B35]" />
            Remember me
          </label>
          <Link to="/forgot-password" className="text-sm text-green hover:underline">Forgot password?</Link>
        </div>
        <Button className="w-full" size="lg" disabled={busy || !configured} type="submit">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Sign in
        </Button>
      </form>
      <GoogleButton onError={setError} label="Continue with Google" />
      <p className="mt-6 text-center text-sm text-ink/60">New to PawMart? <Link to="/register" className="font-semibold text-green hover:underline">Create account</Link></p>
    </AuthShell>
  )
}

export function Register() {
  const { configured } = useAuth()
  const navigate = useNavigate()
  const [f, setF] = useState({ firstName: '', lastName: '', email: '', password: '', confirmPassword: '', agreed: false })
  const [showPw, setShowPw] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrs, setFieldErrs] = useState<Record<string, string>>({})
  const set = (k: keyof typeof f, v: string | boolean) => setF((s) => ({ ...s, [k]: v }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const errs = validateRegistration(f)
    setFieldErrs(errs as Record<string, string>)
    if (Object.keys(errs).length) return
    setBusy(true); setError(null)
    try {
      const cred = await registerWithEmail(f.email.trim(), f.password, `${f.firstName} ${f.lastName}`.trim())
      // With email confirmation ON there is no session yet — the DB trigger
      // created the profile server-side; the client insert would fail RLS.
      // ensureUserProfile is only safe when a session exists (auto-confirm).
      if (cred.user && cred.session) {
        await ensureUserProfile(cred.user, { firstName: f.firstName.trim(), lastName: f.lastName.trim() })
      }
      navigate('/verify-email', { replace: true })
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'Registration failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Create your account" sub="Join PawMart to adopt your new companion">
      <ErrorBox message={error} />
      <form className="space-y-4" onSubmit={submit} noValidate>
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" error={fieldErrs.firstName}>
            <Input autoComplete="given-name" placeholder="Jane" value={f.firstName} onChange={(e) => set('firstName', e.target.value)} />
          </Field>
          <Field label="Last name" error={fieldErrs.lastName}>
            <Input autoComplete="family-name" placeholder="Doe" value={f.lastName} onChange={(e) => set('lastName', e.target.value)} />
          </Field>
        </div>
        <Field label="Email" error={fieldErrs.email}>
          <Input type="email" autoComplete="email" placeholder="you@example.com" value={f.email} onChange={(e) => set('email', e.target.value)} />
        </Field>
        <Field label="Password" error={fieldErrs.password}>
          <div className="relative">
            <Input type={showPw ? 'text' : 'password'} autoComplete="new-password" placeholder="8+ chars, letter & number"
              value={f.password} onChange={(e) => set('password', e.target.value)} className="pr-11" />
            <button type="button" onClick={() => setShowPw(!showPw)} aria-label="Toggle password visibility"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-ink/40 hover:text-ink">
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <Field label="Confirm password" error={fieldErrs.confirmPassword}>
          <Input type={showPw ? 'text' : 'password'} autoComplete="new-password" placeholder="Repeat password"
            value={f.confirmPassword} onChange={(e) => set('confirmPassword', e.target.value)} />
        </Field>
        <div>
          <label className="flex items-start gap-2 text-sm text-ink/70">
            <input type="checkbox" checked={f.agreed} onChange={(e) => set('agreed', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-[#064B35]" />
            I agree to the <Link to="/about" className="text-green hover:underline">Terms</Link> and <Link to="/about" className="text-green hover:underline">Privacy Policy</Link>
          </label>
          {fieldErrs.agreed && <p className="mt-1 text-xs text-red-600">{fieldErrs.agreed}</p>}
        </div>
        <Button className="w-full" size="lg" disabled={busy || !configured} type="submit">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Create account
        </Button>
      </form>
      <GoogleButton onError={setError} label="Sign up with Google" />
      <p className="mt-6 text-center text-sm text-ink/60">Already have an account? <Link to="/login" className="font-semibold text-green hover:underline">Sign in</Link></p>
    </AuthShell>
  )
}

export function ForgotPassword() {
  const { configured } = useAuth()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErr, setFieldErr] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const em = validateEmail(email)
    setFieldErr(em)
    if (em) return
    setBusy(true); setError(null)
    try {
      await sendResetEmail(email.trim())
      setSent(true)
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'Could not send the reset email.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Reset your password" sub="We'll email you a secure reset link">
      <ErrorBox message={error} />
      {sent ? (
        <div className="rounded-2xl bg-green/5 p-5 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-green" />
          <p className="mt-3 text-sm text-ink/70">If an account exists for <strong>{email}</strong>, a reset link is on its way. Check your inbox and spam folder.</p>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={submit} noValidate>
          <Field label="Email" error={fieldErr ?? undefined}>
            <Input type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Button className="w-full" size="lg" disabled={busy || !configured} type="submit">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Send reset link
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm"><Link to="/login" className="text-green hover:underline">← Back to sign in</Link></p>
    </AuthShell>
  )
}

export function ResetPassword() {
  const [params] = useSearchParams()
  // Supabase recovery links put tokens in the URL hash; the SDK turns them
  // into a PASSWORD_RECOVERY session automatically (detectSessionInUrl).
  void params
  const navigate = useNavigate()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pw.length < 8) { setError('Use at least 8 characters.'); return }
    if (pw !== pw2) { setError('Passwords do not match.'); return }
    if (pw2 !== pw) return
    setBusy(true); setError(null)
    try {
      await confirmPasswordReset(pw)
      setDone(true)
      setTimeout(() => navigate('/login'), 2000)
    } catch (err) {
      setError(friendlyAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Choose a new password" sub="Almost done">
      <ErrorBox message={error} />
      {done ? (
        <div className="rounded-2xl bg-green/5 p-5 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-green" />
          <p className="mt-3 text-sm text-ink/70">Password updated. Redirecting to sign in…</p>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={submit}>
          {false && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">This reset link is missing its security code. Please request a new one.</p>}
          <Field label="New password"><Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <Field label="Confirm password"><Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></Field>
          <Button className="w-full" size="lg" disabled={busy} type="submit">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Update password
          </Button>
        </form>
      )}
    </AuthShell>
  )
}

export function VerifyEmail() {
  const { user, refresh } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Poll briefly in case the user just clicked the link in another tab.
  useEffect(() => {
    if (!user) return
    const t = setInterval(async () => {
      await refresh()
      if (Boolean(user.email_confirmed_at)) {
        await refresh()
        navigate(((location.state as { from?: string })?.from) ?? '/account', { replace: true })
      }
    }, 4000)
    return () => clearInterval(t)
  }, [user, refresh, navigate, location.state])

  const resend = async () => {
    if (!user) return
    setBusy(true); setError(null)
    try {
      await resendVerificationEmail(user)
      setSent(true)
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'Could not resend the email.')
    } finally {
      setBusy(false)
    }
  }

  const check = async () => {
    if (!user) return
    setBusy(true)
    await refresh()
    await refresh()
    setBusy(false)
    if (Boolean(user.email_confirmed_at)) navigate(((location.state as { from?: string })?.from) ?? '/account', { replace: true })
    else setError('Not verified yet — click the link in your email first.')
  }

  return (
    <AuthShell title="Verify your email" sub={`We sent a verification link to ${user?.email ?? 'your email'}`}>
      <ErrorBox message={error} />
      {sent && <p className="mb-4 rounded-xl bg-green/5 p-3 text-center text-sm text-green">Verification email resent.</p>}
      <p className="text-center text-sm text-ink/65">Click the link in the email, then continue below. Check spam if it doesn't arrive.</p>
      <Button className="mt-5 w-full" size="lg" onClick={check} disabled={busy}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} I've verified — continue
      </Button>
      <Button className="mt-3 w-full" size="lg" variant="outline" onClick={resend} disabled={busy || !user}>
        Resend verification email
      </Button>
      <p className="mt-6 text-center text-sm"><Link to="/login" className="text-green hover:underline">Use a different account</Link></p>
    </AuthShell>
  )
}
