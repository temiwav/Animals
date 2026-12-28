import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, XCircle, Loader2, RefreshCw, AlertTriangle } from 'lucide-react'
import { getIntegrationStatus, testIntegration, listAiModels, setBachsEnvironment, sendTestEmail, setIntegrationSecret, removeIntegrationSecret, type IntegrationStatus } from '@/services/integrations'
import { isApiConfigured, callApi } from '@/services/api'
import { isSupabaseConfigured } from '@/lib/supabase'
import { Button } from '@/components/ui'
import { PageTitle, Card, Loading, ErrorBox, Notice, ConfirmDialog } from './shared'

const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api').replace(/\/$/, '')
const WEBHOOK_URL = `${API_BASE.startsWith('http') ? API_BASE : location.origin + API_BASE}/webhooks/bachs`

function StatusDot({ ok }: { ok: boolean | null }) {
  if (ok === null) return <span className="h-2.5 w-2.5 rounded-full bg-ink/20" />
  return ok ? <CheckCircle2 className="h-4 w-4 text-green" /> : <XCircle className="h-4 w-4 text-red-600" />
}

function Row({ label, value, ok }: { label: string; value: React.ReactNode; ok?: boolean | null }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-ink/5 py-2 text-sm last:border-0">
      <span className="text-ink/60">{label}</span>
      <span className="flex items-center gap-2 font-medium">{ok !== undefined && <StatusDot ok={ok} />}{value}</span>
    </div>
  )
}

// Masked write-only credential input — value goes straight to the Worker's
// setIntegrationSecret endpoint (stored in the service-role-only app_secrets
// table). Never displays or retrieves the stored value; blank submits are
// ignored so existing secrets can't be wiped accidentally.
function SecretField({ name, label, configured, onSaved }: { name: string; label: string; configured?: boolean; onSaved: (msg: string) => void }) {
  const [v, setV] = useState('')
  const [busy, setBusy] = useState(false)
  const [e, setE] = useState<string | null>(null)
  const isText = label.startsWith('~') // '~' prefix renders a plain text field (non-secret config)
  const display = isText ? label.slice(1) : label
  const save = async () => {
    if (!v.trim()) return
    setBusy(true); setE(null)
    try {
      await setIntegrationSecret(name, v.trim())
      setV('')
      onSaved(`${display} saved.`)
    } catch (err) { setE((err as Error).message) } finally { setBusy(false) }
  }
  const remove = async () => {
    if (!confirm(`Remove ${display}? The integration will stop working until a new value is saved.`)) return
    setBusy(true); setE(null)
    try {
      await removeIntegrationSecret(name)
      onSaved(`${display} removed.`)
    } catch (err) { setE((err as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="flex items-center justify-between gap-2 border-b border-ink/5 py-2 text-sm last:border-0">
      <span className="text-ink/60">{display}</span>
      <span className="flex items-center gap-2">
        <input
          type={isText ? 'text' : 'password'} autoComplete="off" placeholder={configured ? (isText ? 'saved — type to replace' : '•••••• saved') : '••••••'} value={v}
          onChange={(ev) => setV(ev.target.value)}
          className="w-40 rounded-lg border border-ink/15 px-2 py-1 text-xs"
        />
        <Button variant="ghost" size="sm" onClick={save} disabled={busy || !v.trim()}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Save'}
        </Button>
        {configured && (
          <Button variant="ghost" size="sm" onClick={remove} disabled={busy} className="text-red-600">Remove</Button>
        )}
      </span>
      {e && <p className="text-xs text-red-600">{e}</p>}
    </div>
  )
}

// Fetches the models the configured key can actually call and lets the admin
// save one as AI_MODEL — prevents unsupported-model failures like a model the
// provider hasn't rolled out to this key yet.
function ModelPicker({ current, onSaved }: { current: string; onSaved: (msg: string) => void }) {
  const [models, setModels] = useState<string[] | null>(null)
  const [provider, setProvider] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [e, setE] = useState<string | null>(null)
  const load = async () => {
    setBusy(true); setE(null)
    try {
      const r = await listAiModels()
      setModels(r.models)
      setProvider(r.provider)
      if (r.models.length === 0) setE('The provider returned no generation models for this key.')
    } catch (err) { setModels(null); setProvider(null); setE((err as Error).message) } finally { setBusy(false) }
  }
  const pick = async (m: string) => {
    if (!m) return
    setBusy(true); setE(null)
    try {
      await setIntegrationSecret('AI_MODEL', m)
      onSaved(`Model saved: ${m}`)
    } catch (err) { setE((err as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="flex items-center justify-between gap-2 border-b border-ink/5 py-2 text-sm last:border-0">
      <span className="text-ink/60">Available models</span>
      <span className="flex items-center gap-2">
        {models ? (
          <>
            <select value="" onChange={(ev) => void pick(ev.target.value)} disabled={busy}
              title={provider ? `Models from: ${provider}` : undefined}
              className="w-48 rounded-lg border border-ink/15 px-2 py-1 text-xs">
              <option value="">Select to save…</option>
              {models.map((m) => <option key={m} value={m}>{m}{m === current ? ' (current)' : ''}</option>)}
            </select>
            <Button variant="ghost" size="sm" onClick={load} disabled={busy} title="Refresh model list">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            </Button>
          </>
        ) : (
          <Button variant="ghost" size="sm" onClick={load} disabled={busy}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Load available models'}
          </Button>
        )}
      </span>
      {models && provider && <p className="mt-1 w-full text-[11px] text-ink/50">{models.length} model{models.length === 1 ? '' : 's'} from {provider === 'gemini' ? 'Google Gemini' : 'OpenAI-compatible'} — only this provider's models are listed.</p>}
      {e && <p className="text-xs text-red-600">{e}</p>}
      {models && current && !models.includes(current) && (
        <p className="text-xs text-amber-700">Saved model "{current}" is not in this key's list — pick one above.</p>
      )}
    </div>
  )
}

function IntegrationCard({ title, children, onTest, testing, check }: {
  title: string; children: React.ReactNode; onTest?: () => void; testing?: boolean
  check?: { ok: boolean; detail: string; at: string }
}) {
  return (
    <Card>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        {onTest && (
          <Button variant="ghost" size="sm" onClick={onTest} disabled={testing}>
            {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Test connection
          </Button>
        )}
      </div>
      {children}
      {check && (
        <p className={`mt-3 rounded-xl p-2.5 text-xs ${check.ok ? 'bg-green/10 text-green' : 'bg-red-50 text-red-700'}`}>
          Last test {new Date(check.at).toLocaleString()}: {check.detail}
        </p>
      )}
    </Card>
  )
}

export default function IntegrationsAdmin() {
  const qc = useQueryClient()
  const { data, isLoading, error, refetch } = useQuery<IntegrationStatus>({
    queryKey: ['integrations'], queryFn: getIntegrationStatus, enabled: isApiConfigured,
  })
  const [testing, setTesting] = useState<string | null>(null)
  const [confirmLive, setConfirmLive] = useState(false)
  const [confirmSandbox, setConfirmSandbox] = useState(false)
  const [switching, setSwitching] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [testEmailMsg, setTestEmailMsg] = useState<string | null>(null)
  const [diag, setDiag] = useState<string | null>(null)
  const [diagBusy, setDiagBusy] = useState(false)
  const checkRoles = async () => {
    setDiagBusy(true); setDiag(null)
    try {
      const r = await callApi<Record<string, never>, { uid: string; email: string | null; roles: string[]; rolesLookupError: string | null }>('whoami', {})
      setDiag(`uid: ${r.uid}\nemail: ${r.email}\nroles: ${r.roles.join(', ') || 'none'}${r.rolesLookupError ? `\nlookup error: ${r.rolesLookupError}` : ''}`)
    } catch (e) { setDiag(`whoami failed: ${(e as Error).message}`) }
    finally { setDiagBusy(false) }
  }

  if (!isApiConfigured) return <ErrorBox>Backend API is not configured — set VITE_API_BASE_URL.</ErrorBox>
  if (isLoading) return <Loading />
  if (error || !data) return (
    <div>
      <ErrorBox>{(error as Error)?.message ?? 'Failed to load integration status.'}</ErrorBox>
      <div className="mt-3 flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={checkRoles} disabled={diagBusy}>
          {diagBusy ? 'Checking…' : 'Check backend roles'}
        </Button>
        <span className="text-xs text-ink/50">Shows exactly which roles the Worker resolves for your account.</span>
      </div>
      {diag && <pre className="mt-3 overflow-x-auto rounded-xl bg-ink/5 p-3 text-xs">{diag}</pre>}
    </div>
  )

  const sendTest = async () => {
    setTesting('test-email'); setTestEmailMsg(null); setErr(null)
    try { const r = await sendTestEmail(); setTestEmailMsg(`Test email sent to ${r.to}.`) }
    catch (e) { setErr((e as Error).message) } finally { setTesting(null) }
  }

  const runTest = async (id: 'supabase' | 'bachs' | 'cloudinary' | 'email' | 'ai') => {
    setTesting(id); setErr(null)
    try { await testIntegration(id); await qc.invalidateQueries({ queryKey: ['integrations'] }) }
    catch (e) { setErr((e as Error).message) } finally { setTesting(null) }
  }

  const switchEnv = async (target: 'sandbox' | 'live') => {
    setSwitching(true); setErr(null)
    try {
      await setBachsEnvironment(target)
      setNotice(`Bachs environment switched to ${target.toUpperCase()}.`)
      await refetch()
    } catch (e) { setErr((e as Error).message) } finally { setSwitching(false); setConfirmLive(false); setConfirmSandbox(false) }
  }

  const b = data.bachs
  return (
    <div>
      <PageTitle title="Integrations" sub="External service configuration and health — secrets are stored AES-256-GCM encrypted and never displayed." />
      <Notice msg={notice} />{err && <ErrorBox>{err}</ErrorBox>}
      {data.secrets?.encryption === 'missing' && (
        <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          <AlertTriangle className="mr-1 inline h-4 w-4" />
          Credential storage is unavailable: set <code>SECRETS_ENCRYPTION_KEY</code> as a Vercel environment variable (any random 32+ character string), then redeploy. Saving fields below will fail until then.
        </p>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        <IntegrationCard title="Supabase" onTest={() => runTest('supabase')} testing={testing === 'supabase'} check={data.lastChecks?.supabase}>
          <Row label="Project URL" value={data.supabase.url ?? '—'} ok={Boolean(data.supabase.url)} />
          <Row label="Service-role key (Worker)" value={data.supabase.serviceRoleKey} ok={data.supabase.serviceRoleKey === 'configured'} />
          <Row label="Frontend anon key" value={isSupabaseConfigured ? 'configured' : 'missing'} ok={isSupabaseConfigured} />
          <Row label="RLS" value="Policy-enforced — see migration 0002" ok={null} />
        </IntegrationCard>

        <IntegrationCard title="Bachs Payments" onTest={() => runTest('bachs')} testing={testing === 'bachs'} check={data.lastChecks?.bachs}>
          <Row label="Environment" value={<span className={b.environment === 'live' ? 'font-bold text-red-600' : 'font-bold text-green'}>{b.environment.toUpperCase()}</span>} ok={b.environment === 'sandbox'} />
          <Row label={`API key (${b.environment})`} value={b.apiKey} ok={b.apiKey === 'configured'} />
          <Row label="Webhook secret" value={b.webhookSecret} ok={b.webhookSecret === 'configured'} />
          <Row label="Base URL" value={b.baseUrl ?? '—'} ok={Boolean(b.baseUrl)} />
          <Row label="Live credentials" value={b.liveCredentials} ok={b.liveCredentials === 'configured'} />
          <Row label="Webhook endpoint" value={WEBHOOK_URL} ok={Boolean(WEBHOOK_URL)} />
          <SecretField configured={b.apiKey === 'configured'} name="BACHS_API_KEY" label={`API key (${b.environment}) — update`} onSaved={(m) => { setNotice(m); void refetch() }} />
          <SecretField configured={b.webhookSecret === 'configured'} name="BACHS_WEBHOOK_SECRET" label="Webhook secret — update" onSaved={(m) => { setNotice(m); void refetch() }} />
          <Row label="Last webhook" value={b.lastWebhook ? `${b.lastWebhook.type} · ${new Date(b.lastWebhook.receivedAt).toLocaleString()}` : 'none received'} ok={null} />
          <Row label="Last successful payment" value={b.lastPayment ? `${b.lastPayment.reference} · ${(b.lastPayment.amountCents / 100).toFixed(2)} ${b.lastPayment.currency}` : 'none'} ok={b.lastPayment ? true : null} />
          <Row label="Last failed payment" value={b.lastFailedPayment ? `${b.lastFailedPayment.reference} · ${new Date(b.lastFailedPayment.updatedAt).toLocaleString()}` : 'none'} ok={null} />
          <p className="mt-3 text-xs text-ink/50">
            Register this webhook in the Bachs dashboard: <code className="rounded bg-beige px-1">{WEBHOOK_URL}</code>
          </p>
          <div className="mt-3 flex gap-2">
            {b.environment === 'sandbox'
              ? <Button variant="ghost" size="sm" onClick={() => setConfirmLive(true)}>Switch to LIVE…</Button>
              : <Button variant="ghost" size="sm" onClick={() => setConfirmSandbox(true)}>Back to SANDBOX</Button>}
          </div>
        </IntegrationCard>

        <IntegrationCard title="Cloudinary" onTest={() => runTest('cloudinary')} testing={testing === 'cloudinary'} check={data.lastChecks?.cloudinary}>
          <Row label="Cloud name" value={data.cloudinary.cloudName ?? '—'} ok={Boolean(data.cloudinary.cloudName)} />
          <Row label="API key" value={data.cloudinary.apiKey} ok={data.cloudinary.apiKey === 'configured'} />
          <Row label="API secret" value={data.cloudinary.apiSecret} ok={data.cloudinary.apiSecret === 'configured'} />
          <SecretField configured={Boolean(data.cloudinary.cloudName)} name="CLOUDINARY_CLOUD_NAME" label="Cloud name — update" onSaved={(m) => { setNotice(m); void refetch() }} />
          <SecretField configured={data.cloudinary.apiKey === 'configured'} name="CLOUDINARY_API_KEY" label="API key — update" onSaved={(m) => { setNotice(m); void refetch() }} />
          <SecretField configured={data.cloudinary.apiSecret === 'configured'} name="CLOUDINARY_API_SECRET" label="API secret — update" onSaved={(m) => { setNotice(m); void refetch() }} />
          <p className="mt-3 text-xs text-ink/50">Public animal images use worker-signed uploads; veterinary documents use authenticated (private) delivery with expiring signed URLs.</p>
        </IntegrationCard>

        <IntegrationCard title="AI Assistant" onTest={() => runTest('ai')} testing={testing === 'ai'} check={data.lastChecks?.ai}>
          <Row label="Provider" value={data.ai.provider === 'gemini' ? 'Google Gemini (auto-detected)' : 'OpenAI / OpenAI-compatible'} ok={data.ai.apiKey === 'configured'} />
          <Row label="API key" value={<>{data.ai.apiKey}{data.ai.apiKeySource === 'environment' && <span className="ml-1 text-xs text-ink/50">(server env)</span>}</>} ok={data.ai.apiKey === 'configured'} />
          <Row label="Model" value={<>{data.ai.model}{data.ai.modelSource === 'environment' && <span className="ml-1 text-xs text-ink/50">(server env)</span>}</>} ok={null} />
          <Row label="Endpoint" value={data.ai.baseUrl ?? '—'} ok={Boolean(data.ai.baseUrl)} />
          {data.ai.envOverrides?.length > 0 && (
            <p className="rounded-xl bg-amber-50 p-2.5 text-xs text-amber-800">
              Server environment variable{data.ai.envOverrides.length > 1 ? 's' : ''} <code>{data.ai.envOverrides.join(', ')}</code> override{data.ai.envOverrides.length > 1 ? '' : 's'} your dashboard-saved value{data.ai.envOverrides.length > 1 ? 's' : ''}.
              Remove {data.ai.envOverrides.length > 1 ? 'them' : 'it'} from the Vercel project environment to use the dashboard value.
            </p>
          )}
          {data.ai.savedInDashboard && data.ai.apiKey === 'not configured' && (
            <p className="rounded-xl bg-amber-50 p-2.5 text-xs text-amber-800">
              A key is saved but cannot be read — set SECRETS_ENCRYPTION_KEY in the Vercel environment and redeploy.
            </p>
          )}
          <SecretField configured={data.ai.apiKey === 'configured'} name="AI_API_KEY" label="API key — save / replace" onSaved={(m) => { setNotice(m); void refetch() }} />
          <SecretField configured name="AI_MODEL" label="~Model (e.g. gpt-4o-mini)" onSaved={(m) => { setNotice(m); void refetch() }} />
          <ModelPicker key={`${data.ai.provider}:${data.ai.baseUrl ?? ''}`} current={data.ai.model ?? ''} onSaved={(m) => { setNotice(m); void refetch() }} />
          <SecretField configured={Boolean(data.ai.baseUrl)} name="AI_BASE_URL" label="~Custom endpoint URL (optional)" onSaved={(m) => { setNotice(m); void refetch() }} />
          <p className="mt-3 text-xs text-ink/50">
            Any OpenAI-compatible chat-completions API works. Leave the endpoint blank for OpenAI;
            Google AI Studio keys (starting <code className="rounded bg-beige px-1">AIza</code>) auto-route to Gemini.
            Generated drafts always require administrator review — nothing publishes automatically.
          </p>
        </IntegrationCard>

        <IntegrationCard title="Serverless API" check={undefined}>
          <Row label="Reachable" value="yes" ok={data.worker.ok} />
          <Row label="Environment" value={data.worker.environment ?? '—'} ok={null} />
          <Row label="Allowed origins" value={data.worker.frontendOrigin ?? '—'} ok={null} />
        </IntegrationCard>

        <IntegrationCard title="Email — Resend" onTest={() => runTest('email')} testing={testing === 'email'} check={data.lastChecks?.resend}>
          <Row label="API key (Worker secret)" value={data.email.apiKey} ok={data.email.apiKey === 'configured'} />
          <Row label="Sender" value={data.email.sender ?? 'not configured'} ok={Boolean(data.email.sender)} />
          <Row label="App base URL" value={data.email.appBaseUrl ?? '—'} ok={Boolean(data.email.appBaseUrl)} />
          <Row label="Last sent" value={data.email.lastSent ? `${data.email.lastSent.kind} · ${new Date(data.email.lastSent.sentAt).toLocaleString()}` : 'none'} ok={data.email.lastSent ? true : null} />
          <Row label="Last failure" value={data.email.lastFailed ? `${data.email.lastFailed.kind} · ${data.email.lastFailed.error ?? ''}` : 'none'} ok={data.email.lastFailed ? false : null} />
          <SecretField configured={data.email.apiKey === 'configured'} name="RESEND_API_KEY" label="API key — update" onSaved={(m) => { setNotice(m); void refetch() }} />
          <SecretField configured={Boolean(data.email.sender)} name="RESEND_FROM_EMAIL" label="From email — update" onSaved={(m) => { setNotice(m); void refetch() }} />
          <SecretField configured={false} name="RESEND_FROM_NAME" label="From name — update" onSaved={(m) => { setNotice(m); void refetch() }} />
          <SecretField configured={false} name="SUPPORT_EMAIL" label="Support email — update" onSaved={(m) => { setNotice(m); void refetch() }} />
          <p className="mt-3 text-xs text-ink/50">{data.email.note} Update credentials above, or set them as Vercel env vars — never in VITE_* variables.</p>
          <Button variant="ghost" size="sm" className="mt-2" onClick={sendTest} disabled={testing === 'test-email' || !data.email.configured}>
            {testing === 'test-email' ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Send test email to me
          </Button>
          {testEmailMsg && <p className="mt-2 text-xs text-green">{testEmailMsg}</p>}
        </IntegrationCard>

        <IntegrationCard title="Google sign-in — via Supabase Auth">
          <Row label="Configuration location" value="Supabase Dashboard → Authentication → Providers → Google" ok={null} />
          <Row label="Callback URL" value="https://aoqqadjbzpguovggrtxd.supabase.co/auth/v1/callback" ok={null} />
          <Row label="Status" value="Cannot be verified server-side — test by signing in on the live site" ok={null} />
          <p className="mt-3 text-xs text-ink/50">
            Google OAuth is configured in Supabase, not here: 1) create an OAuth client in Google Cloud Console,
            2) enter the Client ID/Secret in Supabase Auth → Providers → Google, 3) add the callback URL above as an
            authorised redirect URI, and ensure https://www.pawmartpet.shop is in Authentication → URL Configuration.
            The client secret is never entered or exposed in PawMart.
          </p>
        </IntegrationCard>
      </div>

      <ConfirmDialog
        open={confirmLive}
        title="Switch Bachs to LIVE?"
        body={<span className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />Live payments charge real customer money. This requires BACHS_LIVE_* secrets to be configured and passes a live credential test before switching.</span>}
        confirmLabel="Switch to LIVE" danger busy={switching}
        onConfirm={() => switchEnv('live')} onCancel={() => setConfirmLive(false)}
      />
      <ConfirmDialog
        open={confirmSandbox}
        title="Switch Bachs back to SANDBOX?"
        body="Sandbox mode stops live charging. Existing live transactions remain recorded."
        confirmLabel="Switch to SANDBOX" busy={switching}
        onConfirm={() => switchEnv('sandbox')} onCancel={() => setConfirmSandbox(false)}
      />
    </div>
  )
}
