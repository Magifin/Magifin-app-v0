import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { firstPerson } from "@/lib/wizard/people"
import {
  bothHaveSalary,
  hasActivity,
  hasSalaryStep,
  isCouple,
  needsChildcareUnderThree,
  needsLoanAmount,
  needsLoanYear,
  needsOldLoanDetails,
  withDefaultAnswers,
  type WizardAnswers,
  loanInsuranceEffect,
} from "@/lib/wizard/answers"
import { needsDirectorStatus, type PersonDetails } from "@/lib/wizard/person-fields"

export interface SavingItem {
  id: string
  title: string
  reason: string
  amount: number
}

const SAVINGS: Record<string, { title: string; reason: string }> = {
  children: {
    title: "Enfants à charge",
    reason: "Une plus grande partie de vos revenus n'est pas imposée.",
  },
  dependants: {
    title: "Autres personnes à charge",
    reason: "Une plus grande partie de vos revenus n'est pas imposée.",
  },
  disability: {
    title: "Handicap reconnu",
    reason: "Une plus grande partie de vos revenus n'est pas imposée.",
  },
  childcare: { title: "Frais de garde d'enfants", reason: "Réduction d'impôt sur les frais de garde." },
  housing: {
    title: "Prêt hypothécaire",
    reason: "Avantage fiscal pour les montants payés sur votre prêt.",
  },
  pensionSavings: { title: "Épargne pension", reason: "Réduction d'impôt sur les montants versés." },
  longTermSavings: {
    title: "Épargne à long terme",
    reason: "Réduction d'impôt sur les montants versés.",
  },
  serviceVouchers: {
    title: "Titres-services et chèques ALE",
    reason: "Réduction d'impôt sur les titres et chèques achetés.",
  },
  homeWorks: { title: "Travaux dans une habitation", reason: "Réduction d'impôt sur le coût des travaux." },
  companyShares: {
    title: "Actions de votre employeur ou de jeunes entreprises",
    reason: "Réduction d'impôt sur les montants investis.",
  },
  businessLoan: {
    title: "Prêt Coup de pouce",
    reason: "Crédit d'impôt wallon pour un prêt à une petite entreprise.",
  },
  dividends: {
    title: "Dividendes exonérés",
    reason: "Vous ne payez pas d'impôt sur une première partie de vos dividendes d'actions.",
  },
  donations: { title: "Dons", reason: "Réduction d'impôt sur vos dons à des associations agréées." },
}

/** Questions behind each advantage. The others are all on the page about expenses. */
const SAVING_STEPS: Record<string, string> = {
  children: "children",
  dependants: "children",
  disability: "situation",
  childcare: "childcare",
  housing: "mortgage",
  pensionSavings: "pension",
  serviceVouchers: "services",
  dividends: "otherIncome",
}

/** Whether the tax return that was added gave the amounts of this advantage */
export function isFromDocument(savingId: string, answers: Partial<WizardAnswers>): boolean {
  return (answers.documentSteps ?? []).includes(SAVING_STEPS[savingId] ?? "expenses")
}

/** Advantages already included in a result */
export function getSavings(result: TaxResult | null): SavingItem[] {
  return (result?.savings ?? []).map(({ id, amount }) => ({
    id,
    amount,
    title: SAVINGS[id]?.title ?? id,
    reason: SAVINGS[id]?.reason ?? "",
  }))
}

const MISSING: Record<string, string> = {
  foreignIncome: "Vos autres revenus de l'étranger",
  investmentIncome: "Vos autres revenus de placements",
  oldHousingLoan: "L'avantage de votre prêt : son montant de départ manque, ou il est trop ancien pour ce calcul",
  previousAverageRate:
    "Le taux moyen de votre dernière année normale, pour vos arriérés ou votre indemnité de licenciement",
  capitalGains: "Vos plus-values : l'impôt retenu est indiqué, mais pas le montant du gain",
}

/** What the calculation leaves out, in words */
export function getMissingParts(result: TaxResult | null): string[] {
  return (result?.missing ?? []).map((id) => MISSING[id] ?? id)
}

export interface IncompleteItem {
  id: string
  /** What is missing, without the person */
  name: string
  label: string
  reason: string
  /** Question to go back to */
  stepId: string
  /** Whose amount it is, when the question asks each person apart */
  missingFor?: Person[]
}

type Person = "you" | "partner"

/** Questions answered with "yes" or half filled in, without the amount the calculation needs */
export function getIncompleteItems(saved: WizardAnswers): IncompleteItem[] {
  const answers = withDefaultAnswers(saved)
  const you = firstPerson(answers)
  const people = isCouple(answers) ? [you, answers.partner] : [you]
  const nobodyHas = (id: "pensionSavings" | "serviceVouchers" | "dividendTaxWithheld" | "foreignDividends") => people.every((p) => !p[id])
  /** The people with this gap in their own details */
  const who = (isMissing: (person: PersonDetails) => unknown, hasPartner = isCouple(answers)): Person[] => [
    ...(isMissing(you) ? (["you"] as const) : []),
    ...(hasPartner && isMissing(answers.partner) ? (["partner"] as const) : []),
  ]
  const whoIsPaid = (isMissing: (person: PersonDetails) => unknown) =>
    hasSalaryStep(answers) ? who((p) => (p.salary ?? 0) > 0 && isMissing(p), bothHaveSalary(answers)) : []
  const withoutTax = whoIsPaid((p) => !p.taxWithheld)
  const withoutContribution = whoIsPaid((p) => p.taxWithheld && p.socialContributionWithheld === undefined)
  const withoutDirectorContribution = hasActivity(answers)
    ? who((p) => (p.directorPay ?? 0) > 0 && p.directorEmployee && p.directorContributionWithheld === undefined)
    : []
  const items: (Omit<IncompleteItem, "name"> | false)[] = [
    withoutTax.length > 0 && {
      id: "tax_withheld",
      label: "Précompte professionnel",
      reason: "Sans ce montant, le remboursement ou le solde à payer n'est pas correct.",
      stepId: "revenu",
      missingFor: withoutTax,
    },
    withoutContribution.length > 0 && {
      id: "social_contribution",
      label: "Cotisation spéciale de sécurité sociale",
      reason: "Sans ce montant, elle est comptée comme encore à payer. Indiquez 0 si rien n'a été retenu.",
      stepId: "revenu",
      missingFor: withoutContribution,
    },
    hasActivity(answers) &&
      people.some(
        (p) =>
          ((p.businessProfit ?? 0) > 0 && p.businessContributions === undefined) ||
          ((p.professionIncome ?? 0) > 0 && p.professionContributions === undefined),
      ) && {
        id: "self_employed_contributions",
        label: "Cotisations sociales d'indépendant",
        reason: "Elles se déduisent de vos revenus. Indiquez 0 si vous n'en avez pas payé.",
        stepId: "activity",
      },
    hasActivity(answers) &&
      people.some(needsDirectorStatus) && {
        id: "director_status",
        label: "Statut social du dirigeant",
        reason: "Sans cette réponse, la cotisation spéciale de sécurité sociale n'est pas comptée.",
        stepId: "activity",
      },
    withoutDirectorContribution.length > 0 && {
        id: "director_contribution",
        label: "Acompte retenu pour la cotisation spéciale du dirigeant",
        reason: "Sans ce montant, elle est comptée comme encore à payer. Indiquez 0 si rien n'a été retenu.",
        stepId: "activity",
        missingFor: withoutDirectorContribution,
      },
    answers.childcare === "Oui" &&
      answers.children + answers.sharedChildren > 0 &&
      (!answers.childcareCost || !answers.childcareDays) && {
        id: "childcare",
        label: "Frais de garde d'enfants",
        reason: "Indiquez le montant payé et le nombre de jours.",
        stepId: "childcare",
      },
    needsChildcareUnderThree(answers) &&
      answers.childcareUnderThree === null && {
        id: "childcare_under_three",
        label: "Garde d'un enfant de moins de 3 ans",
        reason: "Dites si vos frais de garde concernent un enfant de moins de 3 ans. L'avantage pour cet âge n'est pas encore compté.",
        stepId: "childcare",
      },
    answers.hasDividends === "Oui" &&
      nobodyHas("dividendTaxWithheld") &&
      nobodyHas("foreignDividends") && {
        id: "dividends",
        label: "Montant de vos dividendes",
        reason: "Dites où vous les avez reçus et indiquez le montant. Ils ne sont pas encore comptés.",
        stepId: "otherIncome",
      },
    answers.serviceVouchers === "Oui" &&
      nobodyHas("serviceVouchers") && {
        id: "service_vouchers",
        label: "Titres-services",
        reason: "Indiquez le nombre de titres achetés.",
        stepId: "services",
      },
    answers.pensionSaving === "Oui" &&
      nobodyHas("pensionSavings") && {
        id: "pension",
        label: "Épargne pension",
        reason: "Indiquez le montant versé.",
        stepId: "pension",
      },
    answers.housingStatus === "ProprietaireAvecPret" &&
      answers.hasMortgagePayments === "Oui" &&
      (answers.mortgageInterest ?? 0) + (answers.mortgageCapital ?? 0) > 0 &&
      needsLoanYear(answers) &&
      !answers.mortgageYear && {
        id: "mortgage_year",
        label: "Année de votre prêt",
        reason: "L'avantage dépend de l'année où vous avez conclu le prêt.",
        stepId: "mortgage",
      },
    answers.housingStatus === "ProprietaireAvecPret" &&
      answers.hasMortgagePayments === "Oui" &&
      !((answers.mortgageInterest ?? 0) + (answers.mortgageCapital ?? 0)) && {
        id: "mortgage",
        label: "Prêt hypothécaire",
        reason: "Indiquez l'année du prêt et les montants payés.",
        stepId: "mortgage",
      },
    needsLoanAmount(answers) &&
      !answers.mortgageAmount && {
        id: "mortgage_amount",
        label: "Montant emprunté au départ",
        reason: "Pour ce prêt, l'avantage dépend du montant emprunté.",
        stepId: "mortgage",
      },
    needsOldLoanDetails(answers) &&
      answers.ownCadastralIncome === null && {
        id: "own_cadastral_income",
        label: "Revenu cadastral de votre logement",
        reason: "Les intérêts de votre prêt peuvent donner un avantage dans cette limite.",
        stepId: "mortgage",
      },
    answers.housingStatus === "ProprietaireAvecPret" &&
      answers.mortgageInsuranceYesNo === "Oui" &&
      answers.mortgageInsuranceCategory === "solde_restant_du" &&
      answers.mortgageInsuranceAnnualPremium === null &&
      loanInsuranceEffect(answers) === "counts" && {
        id: "mortgage_insurance",
        label: "Assurance solde restant dû",
        reason: `Indiquez ce que vous avez payé en ${answers.taxYear! - 1}, ou 0.`,
        stepId: "mortgageInsurance",
      },
  ]
  return items
    .filter((item) => item !== false)
    .map((item) => {
      const [person, other] = item.missingFor ?? []
      const suffix = !isCouple(answers) || !person || other ? "" : person === "you" ? " (vous)" : " (votre partenaire)"
      return { ...item, name: item.label, label: item.label + suffix }
    })
}
