import type { Region, Status } from "@/lib/wizard/answers"

// Who Magifin calculates for. The home page, the FAQ and the questionnaire take their words from here.
// tests/coverage.test.ts fails when this list and the tax engine do not say the same.

export const REGIONS: Record<NonNullable<Region>, { place: string; isCovered: boolean }> = {
  Wallonie: { place: "en Wallonie", isCovered: true },
  Bruxelles: { place: "à Bruxelles", isCovered: false },
  Flandre: { place: "en Flandre", isCovered: false },
}

export const PEOPLE: Record<NonNullable<Status>, { name: string; isCovered: boolean }> = {
  Salarie: { name: "salariés", isCovered: true },
  Independant: { name: "indépendants", isCovered: true },
  Retraite: { name: "pensionnés", isCovered: true },
  Etudiant: { name: "étudiants", isCovered: false },
}

const list = (words: string[]) => new Intl.ListFormat("fr", { type: "conjunction" }).format(words)
const places = (isCovered: boolean) =>
  list(Object.values(REGIONS).filter((region) => region.isCovered === isCovered).map(({ place }) => place))
const people = (isCovered: boolean) =>
  list(Object.values(PEOPLE).filter((group) => group.isCovered === isCovered).map(({ name }) => name))

/** "en Wallonie" */
export const COVERED_PLACES = places(true)
/** "salariés, indépendants et pensionnés" */
export const COVERED_PEOPLE = people(true)

const missing = [places(false), people(false) && `pour les ${people(false)}`].filter(Boolean)

/** What still has to come, or nothing once everybody is covered */
export const NOT_COVERED_YET = missing.length > 0 ? `Le calcul n'est pas encore disponible ${missing.join(", ni ")}.` : ""
