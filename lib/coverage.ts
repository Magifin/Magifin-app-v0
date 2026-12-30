import type { Region, Status } from "@/lib/wizard/answers"

// Who Magifin calculates for. The home page, the FAQ and the questionnaire take their words from here.
// tests/coverage.test.ts fails when this list and the tax engine do not say the same.

export const REGIONS: Record<NonNullable<Region>, { place: string; isCovered: boolean }> = {
  Wallonie: { place: "en Wallonie", isCovered: true },
  Bruxelles: { place: "à Bruxelles", isCovered: false },
  Flandre: { place: "en Flandre", isCovered: false },
}

/** Someone on unemployment or sickness benefits is calculated too: the home page does not name them. */
export const PEOPLE: Record<Exclude<Status, null | "Allocation">, { name: string; isCovered: boolean }> = {
  Salarie: { name: "salariés", isCovered: true },
  Independant: { name: "indépendants", isCovered: true },
  Retraite: { name: "pensionnés", isCovered: true },
  Etudiant: { name: "étudiants", isCovered: false },
}

/**
 * Situations of independents that would give a wrong amount today, the most common first. The questionnaire asks
 * about them, and shows no amount for someone in one of them. Remove a line here only when the tax engine calculates it.
 */
export const UNCOVERED_CASES = [
  {
    id: "copyright",
    label: "Droits d'auteur",
    text: "Textes, photos, musique, dessins…",
  },
  {
    id: "stopped",
    label: "Activité arrêtée",
    text: "Avec encore des revenus, des frais ou des cotisations après l'arrêt.",
  },
  {
    id: "exceptional",
    label: "Montant exceptionnel",
    text: "Indemnité de départ, bonus ou pécule de vacances anticipé de votre société, honoraires payés en retard par une administration.",
  },
  {
    id: "cpti",
    label: "Pension CPTI",
    text: "Vous versez pour cette pension complémentaire d'indépendant sans société. La PLCI n'est pas concernée.",
  },
  {
    id: "abroad",
    label: "Activité imposée à l'étranger",
    text: "Vous payez aussi des impôts dans un autre pays pour cette activité.",
  },
  {
    id: "familyHelper",
    label: "Aidant d'un membre de la famille",
    text: "Dans son activité d'indépendant, en habitant à la même adresse.",
  },
  {
    id: "sport",
    label: "Sportif, entraîneur ou arbitre",
    text: "Payé pour cela comme indépendant.",
  },
  {
    id: "flatRateFarmer",
    label: "Agriculteur au forfait",
    text: "Revenu calculé par hectare ou par animal, et non avec vos ventes.",
  },
  {
    id: "attributedShare",
    label: "Revenus partagés avec un partenaire aidant",
    text: "Rare. Votre partenaire vous aide sans son propre statut complet : né avant 1956, ou avec déjà un autre emploi.",
    /** Only for two people on one declaration */
    isForCouples: true,
  },
  {
    id: "unknown",
    label: "Autre activité",
    text: "Aucun type d'activité de la liste ne vous correspond.",
  },
] as const satisfies readonly { id: string; label: string; text: string; isForCouples?: boolean }[]

/** What Magifin leaves out of the amount without asking about it. The FAQ names them. */
export const OTHER_GAPS = [
  "Un revenu gagné à l'étranger, autre qu'un salaire",
  "Les droits d'auteur, aussi pour un salarié",
  "Les versements anticipés payés entre le 22 décembre 2026 et le 22 février 2027",
  "Un prêt hypothécaire conclu avant 1989",
  "La vente d'une participation de 20\u00A0% ou plus dans une société",
]

export type UncoveredCase = (typeof UNCOVERED_CASES)[number]["id"]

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
