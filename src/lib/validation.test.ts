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
  it('maps known Firebase codes to friendly messages', () => {
    expect(friendlyAuthError({ code: 'auth/wrong-password' })).toMatch(/incorrect/i)
    expect(friendlyAuthError({ code: 'auth/email-already-in-use' })).toMatch(/already exists/i)
    expect(friendlyAuthError({ code: 'auth/popup-closed-by-user' })).toMatch(/closed/i)
    expect(friendlyAuthError({ code: 'auth/too-many-requests' })).toMatch(/too many/i)
  })
  it('falls back to a generic message for unknown codes', () => {
    expect(friendlyAuthError({ code: 'auth/something-new' })).toMatch(/something went wrong/i)
  })
})
