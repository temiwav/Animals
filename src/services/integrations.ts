import { callApi } from './api'

export interface IntegrationStatus {
  worker: { ok: boolean; environment: string | null; frontendOrigin: string | null }
  supabase: { url: string | null; anonKeyHint: string; serviceRoleKey: 'configured' | 'missing' }
  bachs: {
    environment: 'sandbox' | 'live'
    apiKey: 'configured' | 'missing'
    webhookSecret: 'configured' | 'missing'
    baseUrl: string | null
    liveCredentials: 'configured' | 'missing'
    lastWebhook: { id: string; type: string; receivedAt: string; status?: string } | null
    lastPayment: { reference: string; updatedAt: string; amountCents: number; currency: string } | null
    lastFailedPayment: { reference: string; updatedAt: string } | null
  }
  cloudinary: { cloudName: string | null; apiKey: string; apiSecret: string }
  ai: {
    apiKey: string; apiKeySource: 'dashboard' | 'environment' | null
    model: string; modelSource: 'dashboard' | 'environment' | 'default'
    provider: string; baseUrl: string | null
    savedInDashboard: boolean; envOverrides: string[]
  }
  email: {
    provider: string
    configured: boolean
    apiKey: 'configured' | 'missing'
    sender: string | null
    appBaseUrl: string | null
    lastSent: { kind: string; sentAt: string } | null
    lastFailed: { kind: string; error: string | null; createdAt: string } | null
    note: string
  }
  secrets?: { encryption: 'configured' | 'missing' }
  lastChecks: Record<string, { ok: boolean; detail: string; at: string }>
}

export const getIntegrationStatus = () => callApi<Record<string, never>, IntegrationStatus>('getIntegrationStatus', {})

export const listAiModels = () =>
  callApi<Record<string, never>, { models: string[]; provider: string; current: string }>('listAiModels', {})

export const testIntegration = (id: 'supabase' | 'bachs' | 'cloudinary' | 'email' | 'ai') =>
  callApi<{ id: string }, { ok: boolean; detail: string }>('testIntegration', { id })

export const setBachsEnvironment = (environment: 'sandbox' | 'live') =>
  callApi<{ environment: string; confirm: string }, { environment: string }>(
    'setBachsEnvironment',
    { environment, confirm: `SWITCH_TO_${environment.toUpperCase()}` },
  )

export const setIntegrationSecret = (name: string, value: string) =>
  callApi<{ name: string; value: string }, { saved: boolean; preserved?: boolean }>(
    'setIntegrationSecret',
    { name, value },
  )

export const removeIntegrationSecret = (name: string) =>
  callApi<{ name: string }, { removed: boolean }>('removeIntegrationSecret', { name })

export const sendTestEmail = () =>
  callApi<Record<string, never>, { sent: boolean; to: string }>('sendTestEmail', {})
