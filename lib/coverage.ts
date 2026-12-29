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

/**
 * Situations of independents that would give a wrong amount today. The questionnaire asks about them first, and
 * shows no amount for someone in one of them. Remove a line here only when the tax engine calculates it.
 */
export const UNCOVERED_CASES = [
  {
    id: "attributedShare",
    label: "Une part de vos revenus est attribuée à votre partenaire, qui vous aide",
    text: "Votre partenaire n'a pas son propre statut complet de conjoint aidant. Par exemple : il ou elle est né(e) avant 1956, ou a déjà un autre emploi.",
    /** Only for two people on one declaration */
    isForCouples: true,
  },
  {
    id: "familyHelper",
    label: "Vous êtes l'aidant d'un membre de votre famille",
    text: "Vous l'aidez dans son activité d'indépendant et vous habitez à la même adresse.",
  },
  {
    id: "flatRateFarmer",
    label: "Vous êtes agriculteur, imposé au forfait",
    text: "Votre revenu est calculé par hectare ou par animal, et non avec vos ventes et vos achats.",
  },
  {
    id: "copyright",
    label: "Vous recevez des droits d'auteur",
    text: "Par exemple pour des textes, des photos, de la musique ou des dessins.",
  },
  {
    id: "sport",
    label: "Vous êtes sportif, entraîneur ou arbitre",
    text: "Et vous êtes payé(e) pour cela comme indépendant.",
  },
  {
    id: "stopped",
    label: "Vous avez arrêté votre activité",
    text: "Et vous avez encore reçu de l'argent, ou payé des frais ou des cotisations, après l'arrêt.",
  },
  {
    id: "exceptional",
    label: "Vous avez reçu un montant exceptionnel",
    text: "Une indemnité de départ, un bonus ou un pécule de vacances anticipé de votre société, ou des honoraires payés en retard par une administration.",
  },
  {
    id: "abroad",
    label: "Une partie de votre activité est imposée à l'étranger",
    text: "Vous payez aussi des impôts dans un autre pays pour cette activité.",
  },
  {
    id: "unknown",
    label: "Vous ne savez pas dans quelle activité vous classer",
    text: "Commerçant, artisan, agriculteur, profession libérale ou dirigeant de votre société : rien ne vous correspond.",
  },
] as const satisfies readonly { id: string; label: string; text: string; isForCouples?: boolean }[]

/** What Magifin leaves out of the amount without asking about it. The FAQ names them. */
export const OTHER_GAPS = [
  "Un revenu gagné à l'étranger, autre qu'un salaire",
  "Les droits d'auteur, aussi pour un salarié",
  "La convention de pension pour indépendants sans société (CPTI)",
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
