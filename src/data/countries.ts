// Approved destination scope: United States, United Kingdom, EU member states.
// Regions populate the state/region selector; countries with a generic list
// still allow free-text entry.

export interface Destination {
  code: string
  name: string
  regions: string[]
}

const EU = (code: string, name: string): Destination => ({ code, name, regions: [] })

export const US_STATES = [
  'Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware','Florida','Georgia',
  'Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky','Louisiana','Maine','Maryland',
  'Massachusetts','Michigan','Minnesota','Mississippi','Missouri','Montana','Nebraska','Nevada','New Hampshire',
  'New Jersey','New Mexico','New York','North Carolina','North Dakota','Ohio','Oklahoma','Oregon','Pennsylvania',
  'Rhode Island','South Carolina','South Dakota','Tennessee','Texas','Utah','Vermont','Virginia','Washington',
  'West Virginia','Wisconsin','Wyoming','District of Columbia',
]

export const UK_REGIONS = ['England', 'Scotland', 'Wales', 'Northern Ireland']

export const DESTINATIONS: Destination[] = [
  { code: 'US', name: 'United States', regions: US_STATES },
  { code: 'GB', name: 'United Kingdom', regions: UK_REGIONS },
  EU('AT', 'Austria'), EU('BE', 'Belgium'), EU('BG', 'Bulgaria'), EU('HR', 'Croatia'),
  EU('CY', 'Cyprus'), EU('CZ', 'Czechia'), EU('DK', 'Denmark'), EU('EE', 'Estonia'),
  EU('FI', 'Finland'), EU('FR', 'France'), EU('DE', 'Germany'), EU('GR', 'Greece'),
  EU('HU', 'Hungary'), EU('IE', 'Ireland'), EU('IT', 'Italy'), EU('LV', 'Latvia'),
  EU('LT', 'Lithuania'), EU('LU', 'Luxembourg'), EU('MT', 'Malta'), EU('NL', 'Netherlands'),
  EU('PL', 'Poland'), EU('PT', 'Portugal'), EU('RO', 'Romania'), EU('SK', 'Slovakia'),
  EU('SI', 'Slovenia'), EU('ES', 'Spain'), EU('SE', 'Sweden'),
].sort((a, b) => (a.name === 'United States' || a.name === 'United Kingdom' ? -1 : a.name.localeCompare(b.name)))

export function regionsFor(countryCode: string): string[] {
  return DESTINATIONS.find((d) => d.code === countryCode)?.regions ?? []
}
