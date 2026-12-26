import { formatAmount } from "@/lib/amount"
import { firstPerson } from "@/lib/wizard/people"
import {
  bothHaveSalary,
  getAvailableSteps,
  hasChildren,
  isCouple,
  needsLoanAmount,
  needsOldLoanDetails,
  receivedDividends,
  type WizardAnswers,
} from "@/lib/wizard/answers"
import {
  ACTIVITY_FIELDS,
  EXPENSE_FIELDS,
  OTHER_EXPENSE_FIELDS,
  OTHER_INCOME_GROUPS,
  PENSION_FIELD,
  PROPERTY_FIELDS,
  PUBLIC_SERVANT_FIELD,
  SALARY_FIELDS,
  VOUCHERS_FIELD,
  type PersonDetails,
  type PersonField,
} from "@/lib/wizard/person-fields"

export interface AnswerLine {
  stepId: string
  label: string
  value: string
  isFromDocument: boolean
}

const STATUS = {
  Salarie: "Salarié(e)",
  Independant: "Indépendant(e)",
  Retraite: "Retraité(e)",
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

const CHOICES = new Set(["publicServant", "secondaryActivity", "starter"])

/** The amounts each question asks for one person */
const FIELDS: Record<string, PersonField[]> = {
  revenu: [...SALARY_FIELDS, PUBLIC_SERVANT_FIELD],
  activity: ACTIVITY_FIELDS,
  otherIncome: OTHER_INCOME_GROUPS.flatMap((group) => group.fields),
  services: [{ ...VOUCHERS_FIELD, label: "Titres-services" }],
  pension: [{ ...PENSION_FIELD, label: "Épargne pension" }],
  otherProperty: PROPERTY_FIELDS,
  expenses: [...EXPENSE_FIELDS, ...OTHER_EXPENSE_FIELDS],
}

const euros = (amount: number) => `${formatAmount(amount)}\u00A0€`

function valueOf(field: PersonField, amount: number): string {
  if (CHOICES.has(field.id)) return "Oui"
  const option = field.options?.find(({ value }) => value === amount)
  if (option) return option.label
  if (field.unit === "%") return `${formatAmount(amount)}\u00A0%`
  return field.unit === "titres" ? formatAmount(amount) : euros(amount)
}

/**
 * Everything the calculation starts from, in the order of the questions. Someone who added a tax
 * return sees here which other amounts came with it. Answers that no longer count are left out.
 */
export function listAnswers(answers: WizardAnswers): AnswerLine[] {
  const couple = isCouple(answers)
  const people: [string, PersonDetails][] = [[couple ? " (vous)" : "", firstPerson(answers)]]
  if (couple) people.push([" (partenaire)", answers.partner])

  const isSkipped = (stepId: string) =>
    (stepId === "services" && answers.serviceVouchers !== "Oui") ||
    (stepId === "pension" && answers.pensionSaving !== "Oui") ||
    (stepId === "otherProperty" && answers.hasOtherProperty !== "Oui")

  const own = (stepId: string): [string, string | number | false | null][] => {
    const count = (label: string, value: number): [string, string | false] => [label, value > 0 && String(value)]
    const amount = (label: string, value: number | null): [string, string | false] => [label, !!value && euros(value)]
    switch (stepId) {
      case "taxYear":
        return [["Déclaration", answers.taxYear && `${answers.taxYear}, revenus de ${answers.taxYear - 1}`]]
      case "region":
        return [["Région", answers.region]]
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
          ? [amount("Frais de garde", answers.childcareCost), count("Jours de garde", answers.childcareDays)]
          : []
      case "housing":
        return [["Logement", answers.housingStatus && HOUSING[answers.housingStatus]]]
      case "mortgage":
        return answers.hasMortgagePayments === "Oui"
          ? [
              count("Année du prêt", answers.mortgageYear ?? 0),
              amount("Intérêts du prêt", answers.mortgageInterest),
              amount("Capital remboursé", answers.mortgageCapital),
              amount("Montant emprunté", needsLoanAmount(answers) ? answers.mortgageAmount : null),
              amount("Revenu cadastral du logement", needsOldLoanDetails(answers) ? answers.ownCadastralIncome : null),
            ]
          : []
      case "mortgageInsurance":
        return answers.mortgageInsuranceYesNo === "Oui"
          ? [amount("Assurance liée au prêt", answers.mortgageInsuranceAnnualPremium)]
          : []
      case "expenses":
        return [amount("Dons", answers.donations)]
      default:
        return []
    }
  }

  return getAvailableSteps(answers).flatMap(({ id }) => {
    const isFromDocument = answers.documentSteps.includes(id)
    const amounts = isSkipped(id)
      ? []
      : (FIELDS[id] ?? []).flatMap((field) =>
          people.flatMap(([who, details], i) => {
            // The page about the salary only asks the partner when both have one
            if (id === "revenu" && i === 1 && !bothHaveSalary(answers)) return []
            const value = details[field.id]
            return value ? [[field.label + who, valueOf(field, value)] as [string, string]] : []
          }),
        )
    return [...own(id), ...amounts].flatMap(([label, value]) =>
      value ? [{ stepId: id, label, value: String(value), isFromDocument }] : [],
    )
  })
}
