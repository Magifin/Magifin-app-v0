/** Prices in euros, in one place. Payment is not possible yet. */
export const PRICES = { declaration: 29, month: 5, year: 49 }

export const OFFERS_URL = "/offres"
/** With the simulation, so the way back leads to the same folder */
export const buildOffersUrl = (simulationId?: string) =>
  simulationId ? `${OFFERS_URL}?simulationId=${encodeURIComponent(simulationId)}` : OFFERS_URL
export const SIGN_UP_URL = "/auth/sign-up?from=results"
export const LOGIN_URL = "/auth/login?redirect=/results"
export const PARTNER_URL =
  "https://www.assurances-maron.be/devis-epargne-pension?utm_source=magifin&utm_medium=results&utm_campaign=insurance"
