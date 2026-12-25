import { getIncompleteItems, type IncompleteItem } from "@/lib/optimisations"
import { firstPerson } from "@/lib/wizard/people"
import { hasChildren, isCouple, withDefaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"
import type { PersonFieldId } from "@/lib/wizard/person-fields"

export interface NeededDocument {
  id: string
  name: string
  category: string
  /** True when the amount of this document is already in the answers */
  filledIn: boolean
  stepId: string
}

/** The certificates this person needs, from their own answers */
export function getNeededDocuments(saved: WizardAnswers): NeededDocument[] {
  const answers = withDefaultAnswers(saved)
  const people = isCouple(answers) ? [firstPerson(answers), answers.partner] : [firstPerson(answers)]
  const has = (...ids: PersonFieldId[]) => people.some((p) => ids.some((id) => (p[id] ?? 0) > 0))
  const loan = answers.housingStatus === "ProprietaireAvecPret"

  const documents: (NeededDocument | false)[] = [
    (answers.status === "Salarie" || (answers.alsoSalary === "Oui" && has("salary"))) && {
      id: "salary",
      name: "Fiche de salaire 281.10",
      category: "Salaire",
      filledIn: has("salary") && has("taxWithheld"),
      stepId: "revenu",
    },
    (answers.status === "Retraite" || has("pension")) && {
      id: "pension",
      name: "Fiche de pension 281.11",
      category: "Pension",
      filledIn: has("pension"),
      stepId: "otherIncome",
    },
    has("unemployment") && {
      id: "unemployment",
      name: "Fiche de chômage 281.13",
      category: "Allocations",
      filledIn: true,
      stepId: "otherIncome",
    },
    has("sickness") && {
      id: "sickness",
      name: "Fiche de la mutuelle 281.12",
      category: "Allocations",
      filledIn: true,
      stepId: "otherIncome",
    },
    hasChildren(answers) &&
      answers.childcare === "Oui" && {
        id: "childcare",
        name: "Attestation garde d'enfants 281.86",
        category: "Frais de garde",
        filledIn: answers.childcareCost > 0 && answers.childcareDays > 0,
        stepId: "childcare",
      },
    answers.serviceVouchers === "Oui" && {
      id: "vouchers",
      name: "Attestation titres-services",
      category: "Titres-services",
      filledIn: has("serviceVouchers"),
      stepId: "services",
    },
    answers.pensionSaving === "Oui" && {
      id: "pensionSavings",
      name: "Attestation épargne pension 281.60",
      category: "Épargne pension",
      filledIn: has("pensionSavings"),
      stepId: "pension",
    },
    loan &&
      answers.hasMortgagePayments === "Oui" && {
        id: "mortgage",
        name: "Attestation fiscale de votre prêt",
        category: "Crédit hypothécaire",
        filledIn: (answers.mortgageInterest ?? 0) + (answers.mortgageCapital ?? 0) > 0,
        stepId: "mortgage",
      },
    loan &&
      answers.mortgageInsuranceYesNo === "Oui" && {
        id: "loanInsurance",
        name: "Attestation assurance solde restant dû",
        category: "Assurance",
        filledIn: (answers.mortgageInsuranceAnnualPremium ?? 0) > 0,
        stepId: "mortgageInsurance",
      },
    answers.donations > 0 && {
      id: "donations",
      name: "Attestations de dons",
      category: "Dons",
      filledIn: true,
      stepId: "expenses",
    },
    has("roofInsulation") && {
      id: "roof",
      name: "Facture et attestation de l'entrepreneur",
      category: "Isolation du toit",
      filledIn: true,
      stepId: "expenses",
    },
  ]
  return documents.filter((document) => document !== false)
}

export interface ChecklistItem {
  label: string
  done: boolean
  /** Question that finishes this item */
  stepId?: string
}

/** What is done and what is still open for this declaration */
export function getChecklist(saved: WizardAnswers): { items: ChecklistItem[]; open: IncompleteItem[] } {
  const open = getIncompleteItems(saved)
  const incomplete = new Set(open.map((item) => item.stepId))
  const documents = getNeededDocuments(saved)
  return {
    open,
    items: [
      { label: "Répondre au questionnaire fiscal", done: true },
      ...documents
        .filter((d) => !incomplete.has(d.stepId))
        .map((d) => ({
          label: `Indiquer les montants : ${d.category.toLowerCase()}`,
          done: d.filledIn,
          stepId: d.stepId,
        })),
      ...open.map((item) => ({ label: item.label, done: false, stepId: item.stepId })),
    ],
  }
}
