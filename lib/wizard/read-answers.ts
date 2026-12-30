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
} from "@/lib/wizard/person-fields"
import { UNCOVERED_CASES } from "@/lib/coverage"
import { defaultAnswers, PAPER_IDS, WIZARD_STEPS, type WizardAnswers } from "@/lib/wizard/answers"
import { CERTIFICATE_IDS } from "@/lib/wizard/certificate"
import { readGainDetails } from "@/lib/wizard/gains"
import { readExpenseDetails } from "@/lib/wizard/work-expenses"

const DOCUMENT_ID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i
const MAX_KEPT_DOCUMENTS = 20

const AMOUNTS = [
  ...SALARY_FIELDS,
  ...OTHER_INCOME_GROUPS.flatMap((group) => group.fields),
  ...PROPERTY_FIELDS,
  PENSION_FIELD,
  VOUCHERS_FIELD,
  ...EXPENSE_FIELDS,
  ...OTHER_EXPENSE_FIELDS,
  ...ACTIVITY_FIELDS,
  PUBLIC_SERVANT_FIELD,
].map((field) => field.id)

/** Answers that are a choice. All other answers are amounts, counts, or yes/no. */
const YES_NO = ["Oui", "Non"]
const CHOICES: Partial<Record<keyof WizardAnswers, readonly string[]>> = {
  region: ["Wallonie", "Bruxelles", "Flandre"],
  status: ["Salarie", "Independant", "Retraite", "Allocation", "Etudiant"],
  householdSituation: ["Isole", "Couple", "CoupleDeuxRevenus", "Cohabitant"],
  incomeBracket: ["0-20000", "20000-35000", "35000-50000", "50000-80000", "80000+"],
  housingStatus: ["Locataire", "ProprietaireAvecPret", "ProprietaireSansPret"],
  propertyUse: ["HabitationPropreUnique", "Autre"],
  mortgageInsuranceCategory: ["solde_restant_du", "other"],
  mortgageBorrowers: ["both", "you", "partner"],
  childcare: YES_NO,
  alsoSalary: YES_NO,
  serviceVouchers: YES_NO,
  pensionSaving: YES_NO,
  hasMortgagePayments: YES_NO,
  mortgageInsuranceYesNo: YES_NO,
  hasDividends: YES_NO,
  hasOtherProperty: YES_NO,
}
const FLAGS: (keyof WizardAnswers)[] = ["mortgageInsuranceLinkedToLoan", "noIncome", "alsoSelfEmployed", "bothAged66", "marriedThisYear"]

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isAmount = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value < 1e9

function readPerson(value: unknown): PersonDetails | null {
  if (!isObject(value)) return null
  const person: PersonDetails = {}
  if (value.severeDisability !== undefined && value.severeDisability !== null) {
    if (typeof value.severeDisability !== "boolean") return null
    person.severeDisability = value.severeDisability
  }
  for (const id of AMOUNTS) {
    const amount = value[id]
    if (amount === undefined || amount === null) continue
    if (!isAmount(amount)) return null
    person[id] = amount as number
  }
  return person
}

const INS_CODE = /^\d{5}$/

/** Answers received from a browser. Null when one of them is not valid. Unknown keys are left out. */
export function readAnswers(value: unknown): WizardAnswers | null {
  if (!isObject(value)) return null
  const answers: Record<string, unknown> = { ...defaultAnswers }
  for (const key of Object.keys(defaultAnswers) as (keyof WizardAnswers)[]) {
    const answer = value[key]
    if (answer === undefined) continue
    if (answer === null) {
      if (defaultAnswers[key] !== null) return null
      continue
    }
    if (key === "you" || key === "partner") {
      const person = readPerson(answer)
      if (!person) return null
      answers[key] = person
      continue
    }
    if (key === "importedSteps" || key === "documentSteps") {
      if (!Array.isArray(answer)) return null
      answers[key] = WIZARD_STEPS.map((step) => step.id).filter((id) => answer.includes(id))
      continue
    }
    if (key === "earlierAnswers") {
      if (!isObject(answer) || !isAmount(answer.incomeYear) || !Array.isArray(answer.stepIds)) return null
      const given = answer.stepIds
      const stepIds = WIZARD_STEPS.map((step) => step.id).filter((id) => given.includes(id))
      answers[key] = stepIds.length ? { incomeYear: answer.incomeYear, stepIds } : null
      continue
    }
    if (key === "uncoveredCases") {
      if (!Array.isArray(answer)) return null
      answers[key] = UNCOVERED_CASES.map(({ id }) => id).filter((id) => answer.includes(id))
      continue
    }
    if (key === "documentMunicipalities") {
      if (!Array.isArray(answer)) return null
      answers[key] = answer.filter((code) => typeof code === "string" && INS_CODE.test(code)).slice(0, 3)
      continue
    }
    if (key === "readCertificates") {
      if (!Array.isArray(answer)) return null
      answers[key] = CERTIFICATE_IDS.filter((id) => answer.includes(id))
      continue
    }
    if (key === "salaryEstimates") {
      if (!isObject(answer)) return null
      answers[key] = Object.fromEntries(
        (["you", "partner"] as const).filter((owner) => isAmount(answer[owner])).map((owner) => [owner, answer[owner]]),
      )
      continue
    }
    if (key === "expenseDetails") {
      answers[key] = readExpenseDetails(answer)
      continue
    }
    if (key === "gainDetails") {
      answers[key] = readGainDetails(answer)
      continue
    }
    if (key === "keptDocuments") {
      if (!isObject(answer)) return null
      const kept: WizardAnswers["keptDocuments"] = {}
      for (const id of ["taxReturn", ...CERTIFICATE_IDS, ...PAPER_IDS] as const) {
        const files = answer[id]
        if (!Array.isArray(files)) continue
        const ids = files.filter((file) => typeof file === "string" && DOCUMENT_ID.test(file)).slice(-MAX_KEPT_DOCUMENTS)
        if (ids.length) kept[id] = ids
      }
      answers[key] = kept
      continue
    }
    const valid = CHOICES[key]
      ? CHOICES[key].includes(answer as string)
      : key === "municipality"
        ? typeof answer === "string" && INS_CODE.test(answer)
        : FLAGS.includes(key)
          ? typeof answer === "boolean"
          : isAmount(answer)
    if (!valid) return null
    answers[key] = answer
  }
  return answers as unknown as WizardAnswers
}
