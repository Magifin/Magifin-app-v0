import { formatAmount } from "@/lib/amount"
import { CHOICE_FIELDS, STEP_FIELDS, type AmountId, type HouseholdAmountId } from "@/lib/answer-edit"
import { firstPerson } from "@/lib/wizard/people"
import {
  bothHaveSalary,
  getAvailableSteps,
  hasChildren,
  isCouple,
  isInterestIncluded,
  isOtherHomeLoan,
  needsChildcareUnderThree,
  needsLoanAmount,
  needsLoanYear,
  needsOldLoanDetails,
  receivedDividends,
  type WizardAnswers,
} from "@/lib/wizard/answers"
import { fieldLabel, OTHER_LOAN_INTEREST_UNTIL, type PersonDetails, type PersonField } from "@/lib/wizard/person-fields"

export interface AnswerLine {
  stepId: string
  /** With the person, for a couple: "Salaire imposable (partenaire)" */
  label: string
  name: string
  /** Whose amount it is. Missing for an answer about the household. */
  person?: "you" | "partner"
  value: string
  isFromDocument: boolean
  /** What this amount is called in the answers. Missing for a choice or a number of people. */
  amountId?: AmountId
}

const STATUS = {
  Salarie: "Salarié(e)",
  Independant: "Indépendant(e)",
  Retraite: "Retraité(e)",
  Allocation: "Au chômage ou en maladie",
  Etudiant: "Étudiant(e)",
}
const HOUSEHOLD = {
  Isole: "Isolé(e)",
  Couple: "En couple (un revenu)",
  CoupleDeuxRevenus: "En couple (deux revenus)",
  Cohabitant: "Cohabitation de fait",
}
const HOUSING = {
  Locataire: "Locataire",
  ProprietaireAvecPret: "Propriétaire avec prêt",
  ProprietaireSansPret: "Propriétaire sans prêt",
}

const PROPERTY_USE = { HabitationPropreUnique: "Habitation propre et unique", Autre: "Autre situation" }
const BORROWERS = { both: "Vous deux", you: "Vous", partner: "Votre partenaire" }

const euros = (amount: number) => `${formatAmount(amount)}\u00A0€`

function valueOf(field: PersonField, amount: number): string {
  if (CHOICE_FIELDS.has(field.id)) return "Oui"
  const option = field.options?.find(({ value }) => value === amount)
  if (option) return option.label
  if (field.unit === "%") return `${formatAmount(amount)}\u00A0%`
  return field.unit === "titres" ? formatAmount(amount) : euros(amount)
}

/** The household in a few words, to show whose result it is */
export function describeSituation(answers: WizardAnswers): string[] {
  const { taxYear, status, householdSituation, housingStatus } = answers
  const children = hasChildren(answers) ? answers.children + answers.sharedChildren : 0
  return [
    taxYear && `Déclaration ${taxYear}`,
    status && STATUS[status],
    householdSituation && HOUSEHOLD[householdSituation],
    children > 0 && `${children} enfant${children > 1 ? "s" : ""}`,
    housingStatus && HOUSING[housingStatus],
  ].filter((text) => typeof text === "string")
}

/**
 * Everything the calculation starts from, in the order of the questions. Someone who added a tax
 * return sees here which other amounts came with it. Answers that no longer count are left out.
 * The answers only hold the code of the municipality, so its name is given apart.
 */
export function listAnswers(answers: WizardAnswers, municipality?: string): AnswerLine[] {
  const couple = isCouple(answers)
  const people: ["you" | "partner", PersonDetails][] = [["you", firstPerson(answers)]]
  if (couple) people.push(["partner", answers.partner])
  const labelOf = (name: string, person: "you" | "partner") =>
    couple ? `${name} (${person === "you" ? "vous" : "partenaire"})` : name

  const isSkipped = (stepId: string) =>
    (stepId === "services" && answers.serviceVouchers !== "Oui") ||
    (stepId === "pension" && answers.pensionSaving !== "Oui") ||
    (stepId === "otherProperty" && answers.hasOtherProperty !== "Oui")

  const own = (stepId: string): [string, string | number | false | null, AmountId?][] => {
    const count = (label: string, value: number): [string, string | false] => [label, value > 0 && String(value)]
    const amount = (label: string, id: HouseholdAmountId, isAsked = true): [string, string | false, AmountId] => {
      const value = isAsked ? answers[id] : null
      return [label, !!value && (id === "childcareDays" ? String(value) : euros(value)), id]
    }
    switch (stepId) {
      case "taxYear":
        return [["Déclaration", answers.taxYear && `${answers.taxYear}, revenus de ${answers.taxYear - 1}`]]
      case "region":
        return [["Région", answers.region]]
      case "municipality":
        return [["Commune", municipality ?? null]]
      case "status":
        return [["Statut", answers.status && STATUS[answers.status]]]
      case "situation":
        return [
          ["Ménage", answers.householdSituation && HOUSEHOLD[answers.householdSituation]],
          ["Mariage ou cohabitation légale pendant l'année", answers.marriedThisYear && "Oui"],
          ["Tous les deux 66 ans ou plus", couple && answers.bothAged66 && "Oui"],
        ]
      case "revenu":
        return [["Tranche de salaire", !answers.annualGrossIncome && answers.incomeBracket]]
      case "otherIncome":
        return [["Dividendes d'actions", receivedDividends(answers) === "Oui" && "Oui"]]
      case "children":
        return [
          count("Enfants à charge", answers.children),
          count("Enfants de moins de 3 ans", answers.childrenUnderThree),
          count("Enfants avec un handicap", answers.childrenDisabled),
          count("Enfants en garde alternée", answers.sharedChildren),
          count("Garde alternée, moins de 3 ans", answers.sharedChildrenUnderThree),
          count("Garde alternée, avec un handicap", answers.sharedChildrenDisabled),
          count("Personnes de 66 ans ou plus à charge", answers.dependants66),
          count("Autres personnes à charge", answers.otherDependants),
        ]
      case "childcare":
        return hasChildren(answers) && answers.childcare === "Oui"
          ? [
              amount("Frais de garde", "childcareCost"),
              amount("Jours de garde", "childcareDays"),
              count("Enfants de moins de 3 ans gardés", needsChildcareUnderThree(answers) ? (answers.childcareUnderThree ?? 0) : 0),
            ]
          : []
      case "housing":
        return [["Logement", answers.housingStatus && HOUSING[answers.housingStatus]]]
      case "propertyUse":
        return [["Usage du bien", answers.propertyUse && PROPERTY_USE[answers.propertyUse]]]
      case "mortgage":
        return answers.hasMortgagePayments === "Oui"
          ? [
              count("Année du prêt", needsLoanYear(answers) ? (answers.mortgageYear ?? 0) : 0),
              amount("Intérêts du prêt", "mortgageInterest", !isOtherHomeLoan(answers) || (answers.taxYear ?? 0) <= OTHER_LOAN_INTEREST_UNTIL),
              amount(isInterestIncluded(answers) && answers.mortgageInterest === null ? "Intérêts et capital remboursés" : "Capital remboursé", "mortgageCapital"),
              amount("Montant emprunté", "mortgageAmount", needsLoanAmount(answers)),
              amount("Revenu cadastral du logement", "ownCadastralIncome", needsOldLoanDetails(answers)),
              count(`Enfants à charge le 1er janvier ${(answers.mortgageYear ?? 0) + 1}`, needsOldLoanDetails(answers) ? answers.mortgageChildren : 0),
              ["Qui rembourse le prêt", couple && answers.mortgageBorrowers && BORROWERS[answers.mortgageBorrowers]],
            ]
          : []
      case "mortgageInsurance":
        return answers.mortgageInsuranceYesNo === "Oui"
          ? [amount("Assurance liée au prêt", "mortgageInsuranceAnnualPremium")]
          : []
      case "expenses":
        return [amount("Dons", "donations")]
      default:
        return []
    }
  }

  return getAvailableSteps(answers).flatMap(({ id }) => {
    const isFromDocument = answers.documentSteps.includes(id)
    const personal = (name: string, person: "you" | "partner", value: string, amountId?: AmountId): AnswerLine => ({
      stepId: id,
      label: labelOf(name, person),
      name,
      person,
      value,
      isFromDocument,
      amountId,
    })
    const disabilities =
      id === "situation"
        ? people.flatMap(([person, details]) =>
            details.severeDisability ? [personal("Handicap lourd reconnu", person, "Oui")] : [],
          )
        : []
    const amounts = isSkipped(id)
      ? []
      : (STEP_FIELDS[id] ?? []).flatMap((field) =>
          people.flatMap(([person, details]) => {
            // The page about the salary only asks the partner when both have one
            if (id === "revenu" && person === "partner" && !bothHaveSalary(answers)) return []
            const value = details[field.id]
            return value ? [personal(fieldLabel(field, answers.taxYear), person, valueOf(field, value), field.id)] : []
          }),
        )
    const household = own(id).flatMap(([name, value, amountId]) =>
      value ? [{ stepId: id, label: name, name, value: String(value), isFromDocument, amountId }] : [],
    )
    return [...household, ...disabilities, ...amounts]
  })
}
