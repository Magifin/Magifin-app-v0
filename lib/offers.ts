import type { FolderTab } from "@/lib/resume-url"

/** Prices in euros, in one place. Payment is not possible yet. */
export const PRICES = { declaration: 29, month: 5, year: 49 }

export const OFFERS_URL = "/offres"
/** The two ways to unlock a declaration */
export type PaidOffer = "declaration" | "year"

interface OffersContext {
  simulationId?: string
  /** The open tab, so the way back leads to the same place */
  tab?: FolderTab
  /** The declaration to unlock */
  taxYear?: number
  /** The offer that was already chosen */
  offer?: PaidOffer
}

export function buildOffersUrl(context: OffersContext = {}): string {
  const params = Object.entries(context).filter(([, value]) => value !== undefined)
  if (!params.length) return OFFERS_URL
  return `${OFFERS_URL}?${new URLSearchParams(params.map(([key, value]) => [key, String(value)]))}`
}

/** What someone who already paid keeps, such as "Votre déclaration 2026 reste débloquée." */
export function describeUnlocked(years: number[]): string {
  return years.length === 1
    ? `Votre déclaration ${years[0]} reste débloquée.`
    : `Vos déclarations ${years.join(" et ")} restent débloquées.`
}

export const SIGN_UP_URL = "/auth/sign-up?from=results"
export const LOGIN_URL = "/auth/login?redirect=/results"
/** The page about insurance in the personal space */
export const INSURANCE_URL = "/dashboard/assurances"
export const PARTNER_URL =
  "https://www.assurances-maron.be/devis-epargne-pension?utm_source=magifin&utm_medium=results&utm_campaign=insurance"
