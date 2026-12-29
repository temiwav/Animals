export type Category = 'dog' | 'cat'
export type Gender = 'male' | 'female'
export type SizeClass = 'small' | 'medium' | 'large' | 'giant'
export type AnimalStatus = 'available' | 'reserved' | 'sold' | 'unavailable'

export interface Breed {
  id: string
  slug: string
  name: string
  category: Category
  image: string
  origin: string
  sizeClass: SizeClass
  temperament: string[]
}

/** Phase-1 demonstration animal record — replaced by Firestore data. */
export interface Animal {
  id: string // human-readable animal code, e.g. PM-D-0001
  uuid?: string // database primary key when sourced from Firestore
  name: string
  category: Category
  breedSlug: string
  breedName: string
  ageMonths: number
  gender: Gender
  weightKg: number
  colour: string
  sizeClass: SizeClass
  price: number
  originalPrice?: number
  status: AnimalStatus
  location: string
  images: string[]
  description: string
  healthSummary: string
  vetVerified: boolean
  microchipped: boolean
  vaccinated: boolean
  featured?: boolean
  bestseller?: boolean
  listedAt: string
  /** Marks demonstration data — demo animals are never genuine stock. */
  isDemo?: boolean
  /** True when the displayed photo is a placeholder or bundled breed/stock
   *  image — never imply it depicts the actual animal for sale. */
  representativeImage?: boolean
}
