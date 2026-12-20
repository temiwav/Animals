import { describe, it, expect } from 'vitest'
import { validateRegistration, validateEmail } from './validation'
import { friendlyAuthError } from '@/services/auth'

const base = {
  firstName: 'Jane',
  lastName: 'Doe',
  email: 'jane@example.com',
  password: 'password1',
  confirmPassword: 'password1',
  agreed: true,
}

describe('validateRegistration', () => {
  it('accepts a valid registration', () => {
    expect(validateRegistration(base)).toEqual({})
  })
  it('requires all fields', () => {
    const errs = validateRegistration({ ...base, firstName: '', lastName: '', email: '', password: '', confirmPassword: '', agreed: false })
    expect(errs.firstName).toBeTruthy()
    expect(errs.lastName).toBeTruthy()
    expect(errs.email).toBeTruthy()
    expect(errs.password).toBeTruthy()
    expect(errs.agreed).toBeTruthy()
  })
  it('rejects a bad email', () => {
    expect(validateRegistration({ ...base, email: 'not-an-email' }).email).toBeTruthy()
  })
  it('enforces password strength', () => {
    expect(validateRegistration({ ...base, password: 'short1', confirmPassword: 'short1' }).password).toBeTruthy()
    expect(validateRegistration({ ...base, password: 'onlyletters', confirmPassword: 'onlyletters' }).password).toBeTruthy()
  })
  it('rejects mismatched confirmation', () => {
    expect(validateRegistration({ ...base, confirmPassword: 'different1' }).confirmPassword).toBeTruthy()
  })
})

describe('validateEmail', () => {
  it('accepts valid emails and rejects invalid ones', () => {
    expect(validateEmail('a@b.co')).toBeNull()
    expect(validateEmail('')).toBeTruthy()
    expect(validateEmail('bad')).toBeTruthy()
  })
})

describe('friendlyAuthError', () => {
  it('maps known Supabase errors to friendly messages', () => {
    expect(friendlyAuthError({ message: 'Invalid login credentials' })).toMatch(/incorrect/i)
    expect(friendlyAuthError({ code: 'email_exists', message: 'User already registered' })).toMatch(/already exists/i)
    expect(friendlyAuthError({ message: 'Email not confirmed' })).toMatch(/confirm/i)
    expect(friendlyAuthError({ message: 'For security purposes, you can only request this once every 60 seconds. rate limit exceeded' })).toMatch(/too many|rate/i)
  })
  it('falls back to a generic message for unknown errors', () => {
    expect(friendlyAuthError({ message: 'bizarre internal failure' })).toMatch(/something went wrong/i)
  })
})
