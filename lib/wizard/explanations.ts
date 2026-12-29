import { formatAmount } from "@/lib/amount"
import type { FiscalRuleValues } from "@/lib/wizard/use-fiscal-rules"

/** What the "i" next to a question opens: one sentence, then the conditions */
export interface Explanation {
  term: string
  text: string
  points?: string[]
}

const DISABILITY_PROOF = [
  "Preuve : l'attestation de la DG Personnes handicapées, de votre mutuelle ou de Medex.",
  "Le fisc le sait en général déjà. Vérifiez-le dans MyMinfin, et ajoutez-le s'il manque.",
]

export const DISABILITY: Explanation = {
  term: "Handicap lourd reconnu",
  text: "Une plus grande partie de vos revenus n'est pas imposée. Le handicap doit être reconnu avant vos 65 ans.",
  points: [
    "Un cas suffit : 66\u00A0% d'incapacité permanente, 9 points de perte d'autonomie, ou une capacité de gain d'un tiers ou moins (invalidité de la mutuelle).",
    ...DISABILITY_PROOF,
  ],
}

export const CHILD_DISABILITY: Explanation = {
  term: "Enfant avec un handicap lourd",
  text: "Il compte pour deux enfants dans le calcul. Son handicap doit être reconnu officiellement, à 66\u00A0% au moins.",
  points: DISABILITY_PROOF,
}

export const childrenHint = (filingYear: number | null) =>
  `Chaque enfant à charge augmente la partie de vos revenus qui n'est pas imposée. Il habite chez vous au 1er janvier${filingYear ? ` ${filingYear}` : ""} et a peu de revenus à lui${
    filingYear && filingYear >= 2026 ? " : environ 12 000\u00A0€ nets par an au maximum" : ""
  }. Un job d'étudiant ne compte qu'en partie.`

export const DEPENDANT_66: Explanation = {
  term: "Parent en situation de dépendance",
  text: "Un parent, un grand-parent, un frère ou une sœur de 66 ans ou plus que vous accueillez chez vous.",
  points: [
    "Cette personne habite avec vous au 1er janvier.",
    "Sa perte d'autonomie est d'au moins 9 points, reconnue par la DG Personnes handicapées, sa mutuelle ou Medex.",
  ],
}

export const OTHER_DEPENDANT: Explanation = {
  term: "Autres personnes à charge",
  text: "Un parent, un grand-parent, un frère, une sœur, ou la personne qui vous a élevé(e).",
  points: ["Cette personne habite avec vous au 1er janvier.", "Elle a peu de revenus à elle."],
}

export const donationLimits = (rules: FiscalRuleValues) =>
  `Minimum ${rules.donation_min} € par association et par an. Maximum ${rules.donation_income_share * 100} % de vos revenus nets.`

export const donations = (rules: FiscalRuleValues): Explanation => ({
  term: "Dons à des associations",
  text: `L'État vous rend ${rules.donation_rate * 100} % de vos dons, plus un peu de taxe communale.`,
  points: [
    `Minimum ${rules.donation_min} € par association et par an, en une ou plusieurs fois.`,
    `Maximum ${rules.donation_income_share * 100} % de vos revenus nets.`,
    "L'association est agréée et vous donne une attestation fiscale.",
    "Vos dons sont souvent déjà dans MyMinfin. Vérifiez-les, et ajoutez ceux qui manquent.",
  ],
})

export const childcare = (rules: FiscalRuleValues): Explanation => ({
  term: "Frais de garde",
  text: "La crèche, la garderie de l'école, les stages et les camps comptent.",
  points: [
    "L'enfant a moins de 14 ans, ou moins de 21 ans avec un handicap lourd.",
    `Maximum ${formatAmount(rules.childcare_day_max)} € par jour et par enfant.`,
    "L'organisme est agréé et vous donne une attestation fiscale.",
  ],
})
