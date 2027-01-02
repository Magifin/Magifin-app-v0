import { UNCOVERED_CASES, type UncoveredCase } from "@/lib/coverage"
import type { PersonDetails, PersonFieldId } from "@/lib/wizard/person-fields"
import type { AllGainDetails } from "@/lib/wizard/gains"
import type { AllExpenseDetails } from "@/lib/wizard/work-expenses"

// The answers and the order of the questions. No browser code here: the server uses it too.

// === Types ===
export type Region = "Wallonie" | "Bruxelles" | "Flandre" | null
export type Status = "Salarie" | "Independant" | "Retraite" | "Allocation" | "Etudiant" | null
export type HouseholdSituation =
  | "Isole"
  | "Couple"
  | "CoupleDeuxRevenus"
  | "Cohabitant"
  | null
export type IncomeBracket =
  | "0-20000"
  | "20000-35000"
  | "35000-50000"
  | "50000-80000"
  | "80000+"
  | null

// New fields for exact income input
export type AnnualGrossIncome = number
export type TaxesAlreadyPaid = number
export type HousingStatus =
  | "Locataire"
  | "ProprietaireAvecPret"
  | "ProprietaireSansPret"
  | null
export type PropertyUse = "HabitationPropreUnique" | "Autre" | null
export type YesNo = "Oui" | "Non" | null

export type MortgageBorrowers = "both" | "you" | "partner" | null

/** Papers that Magifin keeps, but can't read */
export const PAPER_IDS = [
  "accounts",
  "contributions",
  "advancePayments",
  "childcare",
  "vouchers",
  "mortgage",
  "loanInsurance",
  "dividends",
  "longTermSavings",
  "aleCheques",
  "donations",
  "roof",
  "gains",
] as const

export type PaperId = (typeof PAPER_IDS)[number]

export interface WizardAnswers {
  taxYear: number | null
  region: Region
  /** INS code of the municipality, for example "92094" */
  municipality: string | null
  /** Municipalities in the addresses of the tax return, until the user has chosen one */
  documentMunicipalities: string[]
  status: Status
  householdSituation: HouseholdSituation
  incomeBracket: IncomeBracket
  annualGrossIncome: AnnualGrossIncome
  taxesAlreadyPaid: TaxesAlreadyPaid
  children: number
  childcare: YesNo
  childcareCost: number
  serviceVouchers: YesNo
  serviceVouchersAmount: number
  pensionSaving: YesNo
  pensionSavingAmount: number
  housingStatus: HousingStatus
  propertyUse: PropertyUse
  mortgageInterest: number | null
  mortgageCapital: number | null
  hasMortgagePayments: YesNo
  mortgageInsuranceYesNo: YesNo
  mortgageInsuranceCategory: MortgageInsuranceCategory
  mortgageInsuranceAnnualPremium: number | null
  mortgageInsuranceLinkedToLoan: boolean | null
  /** Amounts of each person. Salary, tax withheld, pension savings and vouchers of the first person have their own keys above. */
  you: PersonDetails
  partner: PersonDetails
  /** Someone on the declaration also works as self-employed, next to another status */
  alsoSelfEmployed: boolean
  /** Self-employed: someone on the declaration also has a salary, a pension or a benefit */
  alsoSalary: YesNo
  /** Situations of independents that Magifin does not calculate yet. Empty: none of them. Null: not answered. */
  uncoveredCases: UncoveredCase[] | null
  /** Said to have had no income at all. Only counts while no income is filled in. */
  noIncome: boolean
  bothAged66: boolean
  /** Code 1003: married or registered as legal cohabitants during the income year */
  marriedThisYear: boolean
  childrenDisabled: number
  childrenUnderThree: number
  /** Children in equal shared custody, not included in `children` */
  sharedChildren: number
  sharedChildrenDisabled: number
  sharedChildrenUnderThree: number
  dependants66: number
  otherDependants: number
  childcareDays: number
  /** How many of the children under 3 are in the childcare costs: they lose the supplement for that age. Null: not answered */
  childcareUnderThree: number | null
  /** Read it with `receivedDividends`: older simulations only have an amount */
  hasDividends: YesNo
  hasOtherProperty: YesNo
  mortgageYear: number | null
  mortgageBorrowers: MortgageBorrowers
  /** The whole amount borrowed. Asked for loans from before 2005 and for other homes. */
  mortgageAmount: number | null
  /**
   * Capital as the tax return of this year has it, already limited to the part that counts. The year and the
   * amount of the loan are then no longer needed, as long as `mortgageCapital` is still this amount.
   */
  declaredLoanCapital: number | null
  /** Dependent children on 1 January after a loan from before 2005 */
  mortgageChildren: number
  /** Code 3100: cadastral income of the own home, not indexed */
  ownCadastralIncome: number | null
  donations: number
  /** Filing year of the tax return these answers were first filled in from */
  importedYear: number | null
  /** Questions that this tax return answered, or that already had an answer when it was added */
  importedSteps: string[]
  /** Questions whose answer really comes from that document */
  documentSteps: string[]
  /**
   * Answers given for an earlier declaration year and kept for this one: the year of those amounts, and the
   * questions the person has not checked yet. There is no result before they are.
   */
  earlierAnswers: { incomeYear: number; stepIds: string[] } | null
  /** Income or saving of each tax certificate that Magifin read, such as "salary" */
  readCertificates: string[]
  /** Salary that Magifin estimated from a payslip of one month. Only counts while the salary is still this amount. */
  salaryEstimates: { you?: number; partner?: number }
  /** How the actual work expenses of each person were added up. The total itself is with the person. */
  expenseDetails: AllExpenseDetails
  /** How the gain on sold investments of each person was added up. The amounts themselves are with the person. */
  gainDetails: AllGainDetails
  /** Files in the user's documents, by what they are: the tax return, the income or saving of a certificate, or another paper */
  keptDocuments: Partial<Record<"taxReturn" | PersonFieldId | PaperId, string[]>>
}

/** Married or legal cohabitants */
export function hasLegalPartner(answers: WizardAnswers): boolean {
  return answers.householdSituation === "Couple" || answers.householdSituation === "CoupleDeuxRevenus"
}

/** Two people on one declaration. In the year of the marriage each partner files alone. */
export function isCouple(answers: WizardAnswers): boolean {
  return hasLegalPartner(answers) && !answers.marriedThisYear
}

export function bothHaveSalary(answers: WizardAnswers): boolean {
  return isCouple(answers) && (answers.householdSituation === "CoupleDeuxRevenus" || answers.status === "Independant")
}

/** A self-employed person only sees the page about the salary after saying they have one */
export function hasSalaryStep(answers: WizardAnswers): boolean {
  return answers.status !== "Independant" || answers.alsoSalary === "Oui"
}

/** Someone who lives on a pension or a benefit is asked for that first, and then for the tax withheld on it */
export function getMainTopic(answers: WizardAnswers): "pension" | "allowances" | null {
  return answers.status === "Retraite" ? "pension" : answers.status === "Allocation" ? "allowances" : null
}

/** Someone on the declaration works as self-employed */
export function hasActivity(answers: WizardAnswers): boolean {
  return answers.status === "Independant" || answers.alsoSelfEmployed
}

/** The situations that stop the calculation. Null while someone who is self-employed has not answered. */
export function getUncoveredCases(answers: WizardAnswers) {
  if (!hasActivity(answers)) return []
  if (!answers.uncoveredCases) return null
  return casesFor(answers).filter(({ id }) => answers.uncoveredCases!.includes(id))
}

/** The situations to ask about */
export const casesFor = (answers: WizardAnswers) =>
  UNCOVERED_CASES.filter((one) => !("isForCouples" in one) || isCouple(answers))

export function hasChildren(answers: WizardAnswers): boolean {
  return answers.children + answers.sharedChildren > 0
}

const paysLoan = (answers: WizardAnswers) =>
  answers.housingStatus === "ProprietaireAvecPret" && answers.hasMortgagePayments === "Oui"

/** Whether anyone on the declaration received share dividends. Null while nobody has said so. */
export function receivedDividends(answers: WizardAnswers): YesNo {
  const people = isCouple(answers) ? [answers.you, answers.partner] : [answers.you]
  return people.some((person) => (person.dividendTaxWithheld ?? 0) > 0 || (person.foreignDividends ?? 0) > 0) ? "Oui" : answers.hasDividends
}

/** The capital still is the one of the tax return of this year */
export function isDeclaredLoan(answers: WizardAnswers): boolean {
  return (
    answers.declaredLoanCapital !== null &&
    answers.importedYear === answers.taxYear &&
    answers.declaredLoanCapital === (answers.mortgageCapital ?? 0)
  )
}

/** For another property, the tax return already says everything the year is needed for */
export function needsLoanYear(answers: WizardAnswers): boolean {
  return paysLoan(answers) && !(answers.propertyUse === "Autre" && isDeclaredLoan(answers))
}

/** The question about the loan is about a property where the person does not live */
export const isOtherHomeLoan = (answers: WizardAnswers) => paysLoan(answers) && answers.propertyUse === "Autre"

/** Interest and capital count together, like in the tax return. Only older loans have a rule for each of them. */
export function isInterestIncluded(answers: WizardAnswers): boolean {
  return (
    answers.propertyUse === "HabitationPropreUnique" && (answers.mortgageYear === null || answers.mortgageYear >= 2005)
  )
}

/** More than any housing advantage of one person, so that a premium on top of it changes nothing */
const ENOUGH_LOAN_PAYMENTS = 5_000

export type LoanInsuranceEffect = "counts" | "alreadyMax" | "noAdvantage"

/** What the premium of the loan insurance changes. It is only asked when it counts. */
export function loanInsuranceEffect(answers: WizardAnswers): LoanInsuranceEffect {
  const isOther = isOtherHomeLoan(answers)
  if ((answers.mortgageYear ?? 0) >= (isOther ? 2024 : 2025)) return "noAdvantage"
  if (!isInterestIncluded(answers)) return "counts"
  const borrowers = isCouple(answers) && (answers.mortgageBorrowers ?? "both") === "both" ? 2 : 1
  const paid = (answers.mortgageInterest ?? 0) + (answers.mortgageCapital ?? 0)
  return answers.hasMortgagePayments === "Oui" && paid >= ENOUGH_LOAN_PAYMENTS * borrowers ? "alreadyMax" : "counts"
}

/** Loan from 1989 to 2004 for the own home, which still has its own rules */
export function needsOldLoanDetails(answers: WizardAnswers): boolean {
  const year = answers.mortgageYear ?? 0
  return paysLoan(answers) && answers.propertyUse === "HabitationPropreUnique" && year >= 1989 && year < 2005
}

/** Only the first part of the amount borrowed gives an advantage */
export function needsLoanAmount(answers: WizardAnswers): boolean {
  if (isDeclaredLoan(answers)) return false
  const year = answers.mortgageYear ?? 0
  return (
    needsOldLoanDetails(answers) ||
    (paysLoan(answers) && answers.propertyUse === "Autre" && year >= 1993 && year <= 2023)
  )
}

/** Saves a change of the answers. Fails with a message that can be shown. */
export type ChangeAnswers = (change: (answers: WizardAnswers) => WizardAnswers) => Promise<void>

export type MortgageInsuranceCategory = "solde_restant_du" | "other" | null

// === Step definitions ===
/** The screens of the questionnaire. Some hold several questions. */
export type PageId =
  | "place"
  | "status"
  | "household"
  | "children"
  | "salary"
  | "activity"
  | "otherIncome"
  | "expenses"
  | "home"
  | "property"

export interface WizardStep {
  id: string
  title: string
  shortTitle: string
  /** The screen that asks this question */
  page: PageId
  condition?: (answers: WizardAnswers) => boolean
}

const hasLoan = (a: WizardAnswers) => a.housingStatus === "ProprietaireAvecPret"

export const WIZARD_STEPS: WizardStep[] = [
  { id: "taxYear", title: "Déclaration fiscale", shortTitle: "Déclaration", page: "place" },
  { id: "region", title: "Votre région", shortTitle: "Région", page: "place" },
  {
    id: "municipality",
    title: "Votre commune",
    shortTitle: "Commune",
    page: "place",
    condition: (a) => a.region === "Wallonie",
  },
  { id: "status", title: "Statut professionnel", shortTitle: "Statut", page: "status" },
  { id: "situation", title: "Situation du ménage", shortTitle: "Ménage", page: "household" },
  { id: "children", title: "Personnes à charge", shortTitle: "À charge", page: "children" },
  {
    id: "revenu",
    title: "Salaire et impôts retenus",
    shortTitle: "Salaire",
    page: "salary",
    condition: hasSalaryStep,
  },
  {
    id: "activity",
    title: "Activité d'indépendant",
    shortTitle: "Indépendant",
    page: "activity",
    condition: hasActivity,
  },
  { id: "otherIncome", title: "Autres revenus", shortTitle: "Autres revenus", page: "otherIncome" },
  { id: "childcare", title: "Frais de garde", shortTitle: "Garde", page: "expenses", condition: hasChildren },
  { id: "services", title: "Titres-services", shortTitle: "Titres-services", page: "expenses" },
  { id: "pension", title: "Épargne pension", shortTitle: "Pension", page: "expenses" },
  { id: "expenses", title: "Autres dépenses", shortTitle: "Dépenses", page: "expenses" },
  { id: "housing", title: "Logement", shortTitle: "Logement", page: "home" },
  { id: "propertyUse", title: "Usage du bien", shortTitle: "Usage bien", page: "home", condition: hasLoan },
  { id: "mortgage", title: "Crédit hypothécaire", shortTitle: "Crédit", page: "home", condition: hasLoan },
  {
    id: "mortgageInsurance",
    title: "Assurance liée au prêt",
    shortTitle: "Assurance prêt",
    page: "home",
    condition: hasLoan,
  },
  { id: "otherProperty", title: "Autres biens immobiliers", shortTitle: "Autres biens", page: "property" },
]

// === Default state ===
export const defaultAnswers: WizardAnswers = {
  taxYear: null,
  region: null,
  municipality: null,
  documentMunicipalities: [],
  status: null,
  householdSituation: null,
  incomeBracket: null,
  annualGrossIncome: 0,
  taxesAlreadyPaid: 0,
  children: 0,
  childcare: null,
  childcareCost: 0,
  serviceVouchers: null,
  serviceVouchersAmount: 0,
  pensionSaving: null,
  pensionSavingAmount: 0,
  housingStatus: null,
  propertyUse: null,
  mortgageInterest: null,
  mortgageCapital: null,
  hasMortgagePayments: null,
  mortgageInsuranceYesNo: null,
  mortgageInsuranceCategory: null,
  mortgageInsuranceAnnualPremium: null,
  mortgageInsuranceLinkedToLoan: null,
  you: {},
  partner: {},
  alsoSelfEmployed: false,
  alsoSalary: null,
  uncoveredCases: null,
  noIncome: false,
  bothAged66: false,
  marriedThisYear: false,
  childrenDisabled: 0,
  childrenUnderThree: 0,
  sharedChildren: 0,
  sharedChildrenDisabled: 0,
  sharedChildrenUnderThree: 0,
  dependants66: 0,
  otherDependants: 0,
  childcareDays: 0,
  childcareUnderThree: null,
  hasDividends: null,
  hasOtherProperty: null,
  mortgageYear: null,
  mortgageBorrowers: null,
  mortgageAmount: null,
  declaredLoanCapital: null,
  mortgageChildren: 0,
  ownCadastralIncome: null,
  donations: 0,
  importedYear: null,
  importedSteps: [],
  documentSteps: [],
  earlierAnswers: null,
  readCertificates: [],
  salaryEstimates: {},
  expenseDetails: {},
  gainDetails: {},
  keptDocuments: {},
}

/** Simulations saved before a question existed do not have its answer */
export function withDefaultAnswers(answers: Partial<WizardAnswers>): WizardAnswers {
  const all = { ...defaultAnswers, ...answers }
  return { ...all, hasDividends: receivedDividends(all) }
}

// === Helper functions ===
/** The questions that apply to these answers, in the order of the screens */
export function getAvailableSteps(answers: WizardAnswers): WizardStep[] {
  const steps = WIZARD_STEPS.filter((step) => !step.condition || step.condition(answers))
  const mainId = answers.status === "Independant" ? "activity" : getMainTopic(answers) ? "otherIncome" : null
  const main = steps.find((step) => step.id === mainId)
  if (!main || !hasSalaryStep(answers)) return steps
  // The main income comes first: the activity, the pension or the benefit. The salary and the tax withheld follow.
  return steps.flatMap((step) => (step === main ? [] : step.id === "revenu" ? [main, step] : [step]))
}

export function getLastCompletedStepId(
  completedStepIds: string[],
  answers: WizardAnswers
): string | null {
  const available = getAvailableSteps(answers)
  for (let i = available.length - 1; i >= 0; i--) {
    if (completedStepIds.includes(available[i].id)) {
      return available[i].id
    }
  }
  return null
}

/** Children under 3, in both kinds of custody */
export const countUnderThree = (answers: WizardAnswers): number =>
  Math.min(answers.childrenUnderThree, answers.children) +
  Math.min(answers.sharedChildrenUnderThree, answers.sharedChildren)

/** With one child, the costs can only be for that child: nothing to ask */
export const asksChildcareUnderThree = (answers: WizardAnswers): boolean =>
  answers.childcare === "Oui" && countUnderThree(answers) > 0 && answers.children + answers.sharedChildren > 1

/** The amount waits for this answer */
export const needsChildcareUnderThree = (answers: WizardAnswers): boolean =>
  asksChildcareUnderThree(answers) && answers.childcareCost > 0

/**
 * Art. 132, 6°: the supplement for a child under 3 cannot be added to the reduction for the childcare of that child.
 * Without an answer, every child under 3 is in the costs: never a result that is too good.
 */
export function childrenUnderThreeInChildcare(answers: WizardAnswers): number {
  if (answers.childcare !== "Oui" || answers.childcareCost <= 0) return 0
  const all = countUnderThree(answers)
  return asksChildcareUnderThree(answers) ? Math.min(answers.childcareUnderThree ?? all, all) : all
}
