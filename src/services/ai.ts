import { callApi } from './api'

export interface AiListingDraft {
  title?: string
  description?: string
  introduction?: string
  breedOverview?: string
  physicalCharacteristics?: string
  temperament?: string
  careGuide?: string
  groomingGuide?: string
  feedingConsiderations?: string
  exerciseRequirements?: string
  trainingRecommendations?: string
  healthConsiderations?: string
  puppyKittenCare?: string
  faqs?: { question: string; answer: string }[]
  seoTitle?: string
  seoDescription?: string
  imageAltText?: string
  generatedAt?: string
  model?: string
}

export interface GenerateListingInput {
  species: string
  breedName: string
  name: string
  gender?: string
  ageOrDob?: string
  colour?: string
  weightKg?: string
  healthNotes?: string
  extraNotes?: string
  force?: boolean // regenerate instead of reusing a stored draft
}

export const generateAnimalListing = (input: GenerateListingInput) =>
  callApi<GenerateListingInput, { draft: AiListingDraft; cached?: boolean }>('generateAnimalListing', input)
