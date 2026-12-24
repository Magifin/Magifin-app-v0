import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { firstPerson } from "@/lib/wizard/people"
import { bothHaveSalary, isCouple, withDefaultAnswers, type WizardAnswers } from "@/lib/wizard-store"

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
  childcare: { title: "Frais de garde d'enfants", reason: "Réduction d'impôt sur les frais de garde." },
  housing: {
    title: "Prêt hypothécaire",
    reason: "Avantage fiscal wallon pour l'achat de votre habitation propre et unique.",
  },
  pensionSavings: { title: "Épargne pension", reason: "Réduction d'impôt sur les montants versés." },
  longTermSavings: {
    title: "Épargne à long terme",
    reason: "Réduction d'impôt sur les montants versés.",
  },
  serviceVouchers: { title: "Titres-services", reason: "Réduction d'impôt par titre acheté." },
  dividends: {
    title: "Précompte sur dividendes",
    reason: "L'impôt retenu sur une première partie de vos dividendes vous est remboursé.",
  },
  donations: { title: "Dons", reason: "Réduction d'impôt sur vos dons à des associations agréées." },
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
  foreignSalaryOfCouple: "L'effet exact du quotient conjugal sur votre salaire étranger",
  investmentIncome: "Vos autres revenus de placements",
  oldHousingLoan: "L'avantage de votre prêt (conclu avant 2005, ou pour un autre bien que votre logement)",
  previousAverageRate:
    "Le taux moyen de votre dernière année normale, pour vos arriérés ou votre indemnité de licenciement",
  unemploymentSupplement: "La réduction supplémentaire pour le chômage",
  replacementIncomeOfCouple:
    "L'effet exact du quotient conjugal sur la réduction pour pensions et allocations",
}

/** What the calculation leaves out, in words */
export function getMissingParts(result: TaxResult | null): string[] {
  return (result?.missing ?? []).map((id) => MISSING[id] ?? id)
}

export interface IncompleteItem {
  id: string
  label: string
  reason: string
  /** Question to go back to */
  stepId: string
}

/** Questions answered with "yes" or half filled in, without the amount the calculation needs */
export function getIncompleteItems(saved: WizardAnswers): IncompleteItem[] {
  const answers = withDefaultAnswers(saved)
  const you = firstPerson(answers)
  const people = isCouple(answers) ? [you, answers.partner] : [you]
  const nobodyHas = (id: "pensionSavings" | "serviceVouchers") => people.every((p) => !p[id])
  const salaries =
    bothHaveSalary(answers) ? [you, answers.partner] : [you]
  const paid = salaries.filter((p) => (p.salary ?? 0) > 0)
  const items: (IncompleteItem | false)[] = [
    paid.some((p) => !p.taxWithheld) && {
      id: "tax_withheld",
      label: "Précompte professionnel (code 286)",
      reason: "Sans ce montant, le remboursement ou le solde à payer n'est pas correct.",
      stepId: "revenu",
    },
    paid.some((p) => p.taxWithheld && p.socialContributionWithheld === undefined) && {
      id: "social_contribution",
      label: "Cotisation spéciale de sécurité sociale (code 287)",
      reason: "Sans ce montant, elle est comptée comme encore à payer. Indiquez 0 si rien n'a été retenu.",
      stepId: "revenu",
    },
    answers.childcare === "Oui" &&
      answers.children + answers.sharedChildren > 0 &&
      (!answers.childcareCost || !answers.childcareDays) && {
        id: "childcare",
        label: "Frais de garde d'enfants",
        reason: "Indiquez le montant payé et le nombre de jours.",
        stepId: "childcare",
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
      (!answers.mortgageYear || !((answers.mortgageInterest ?? 0) + (answers.mortgageCapital ?? 0))) && {
        id: "mortgage",
        label: "Prêt hypothécaire",
        reason: "Indiquez l'année du prêt et les montants payés.",
        stepId: "mortgage",
      },
    answers.housingStatus === "ProprietaireAvecPret" &&
      answers.mortgageInsuranceYesNo === "Oui" &&
      answers.mortgageInsuranceCategory === "solde_restant_du" &&
      !answers.mortgageInsuranceAnnualPremium && {
        id: "mortgage_insurance",
        label: "Assurance solde restant dû",
        reason: "Indiquez la prime payée dans l'année.",
        stepId: "mortgageInsurance",
      },
  ]
  return items.filter((item) => item !== false)
}
