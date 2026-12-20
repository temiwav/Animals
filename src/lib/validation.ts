export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export interface RegistrationFields {
  firstName: string
  lastName: string
  email: string
  password: string
  confirmPassword: string
  agreed: boolean
}

/** Returns a map of field → error message; empty object when valid. */
export function validateRegistration(f: RegistrationFields): Partial<Record<keyof RegistrationFields, string>> {
  const errors: Partial<Record<keyof RegistrationFields, string>> = {}
  if (!f.firstName.trim()) errors.firstName = 'First name is required.'
  if (!f.lastName.trim()) errors.lastName = 'Last name is required.'
  if (!f.email.trim()) errors.email = 'Email is required.'
  else if (!EMAIL_RE.test(f.email)) errors.email = 'Enter a valid email address.'
  if (!f.password) errors.password = 'Password is required.'
  else if (f.password.length < 8) errors.password = 'Use at least 8 characters.'
  else if (!/[a-zA-Z]/.test(f.password) || !/[0-9]/.test(f.password))
    errors.password = 'Include at least one letter and one number.'
  if (f.confirmPassword !== f.password) errors.confirmPassword = 'Passwords do not match.'
  if (!f.agreed) errors.agreed = 'Please agree to the Terms and Privacy Policy.'
  return errors
}

export function validateEmail(email: string): string | null {
  if (!email.trim()) return 'Email is required.'
  if (!EMAIL_RE.test(email)) return 'Enter a valid email address.'
  return null
}
