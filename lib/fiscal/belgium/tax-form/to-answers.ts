import { withDefaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"
import { firstPerson, peopleOf } from "@/lib/wizard/people"
import {
  EXPENSE_FIELDS,
  OTHER_EXPENSE_FIELDS,
  OTHER_INCOME_GROUPS,
  PENSION_FIELD,
  PROPERTY_FIELDS,
  SALARY_FIELDS,
  VOUCHERS_FIELD,
  type PersonField,
  type PersonFieldId,
} from "@/lib/wizard/person-fields"
import {
  BOX,
  HOUSEHOLD_CODES,
  OTHER_HOME_LOAN_CODES,
  OWN_CADASTRAL_INCOME_CODE,
  OWN_HOME_LOAN_CODES,
  PERSON_CODES,
} from "./fields"
import type { TaxFormCodes } from "./read-codes"

/** A line of the screen "Is this correct?" */
export interface FoundAnswer {
  label: string
  value: number
  unit: "€" | "titres" | "nombre"
  person: "you" | "partner" | null
  stepId: string
}

export interface ImportedAnswers {
  /** Only what the document says. A question that is not in here is still to be asked. */
  answers: Partial<WizardAnswers>
  found: FoundAnswer[]
  /** Questions the document answers only in part, with the reason */
  toCheck: { stepId: string; message: string }[]
  /** Codes with a value that Magifin does not use yet, or could not read with certainty */
  notUsed: number[]
}

const FIELDS: { stepId: string; fields: PersonField[] }[] = [
  { stepId: "revenu", fields: SALARY_FIELDS },
  { stepId: "otherIncome", fields: OTHER_INCOME_GROUPS.flatMap((group) => group.fields) },
  { stepId: "services", fields: [{ ...VOUCHERS_FIELD, label: "Titres-services" }] },
  { stepId: "pension", fields: [{ ...PENSION_FIELD, label: "Épargne pension" }] },
  { stepId: "otherProperty", fields: PROPERTY_FIELDS },
  { stepId: "expenses", fields: [...EXPENSE_FIELDS, ...OTHER_EXPENSE_FIELDS] },
]
const PARTNER = 1000

/** Turns the codes of a tax return into answers of the questionnaire */
export function toWizardAnswers({ filingYear, values, unsure }: TaxFormCodes): ImportedAnswers {
  const draft = withDefaultAnswers({})
  const answers: Partial<WizardAnswers> = {}
  const found: FoundAnswer[] = []
  const toCheck: ImportedAnswers["toCheck"] = []
  const used = new Set<number>()

  const set = <K extends keyof WizardAnswers>(key: K, value: WizardAnswers[K]) => {
    draft[key] = value
    answers[key] = value
  }
  const isTicked = (code: number) => {
    if (!values.has(code)) return false
    used.add(code)
    return true
  }
  /** Undefined when none of the codes is filled in */
  const total = (codes: number[]) => {
    const filled = codes.filter((code) => values.has(code))
    filled.forEach((code) => used.add(code))
    return filled.length ? filled.reduce((sum, code) => sum + values.get(code)!, 0) : undefined
  }

  if (filingYear) set("taxYear", filingYear)

  // Household
  const hasPartner = isTicked(BOX.couple)
  const isSeparated = isTicked(BOX.separated)
  const isWidowed = isTicked(BOX.widowed)
  const partnerDied = isTicked(BOX.partnerDiedThisYear)
  const partnerSalary = values.get(PERSON_CODES.salary![0] + PARTNER) ?? 0
  if (hasPartner && !isSeparated) {
    set("householdSituation", partnerSalary > 0 ? "CoupleDeuxRevenus" : "Couple")
    if (isTicked(BOX.marriedThisYear)) set("marriedThisYear", true)
  } else if (isTicked(BOX.single) || isWidowed || isSeparated) {
    set("householdSituation", "Isole")
  }
  if (isSeparated || partnerDied) {
    toCheck.push({
      stepId: "situation",
      message: "Votre situation a peut-être changé pendant l'année. Vérifiez votre situation familiale.",
    })
  }

  // Amounts of each person
  const people = peopleOf(draft, set)
  const change = { you: people.onYouChange, partner: people.onPartnerChange }
  for (const { stepId, fields } of FIELDS) {
    for (const field of fields) {
      for (const person of ["you", "partner"] as const) {
        const codes = PERSON_CODES[field.id as PersonFieldId] ?? []
        const value = total(person === "you" ? codes : codes.map((code) => code + PARTNER))
        if (value === undefined) continue
        change[person](field.id, value)
        const unit = field.unit === "titres" ? "titres" : "€"
        found.push({ label: field.label, value, unit, person, stepId })
      }
    }
  }
  if (isTicked(BOX.severeDisability)) set("you", { ...draft.you, severeDisability: true })
  if (isTicked(BOX.partnerSevereDisability)) set("partner", { ...draft.partner, severeDisability: true })

  const has = (...ids: PersonFieldId[]) =>
    ids.some((id) => (firstPerson(draft)[id] ?? draft.partner[id] ?? 0) > 0)
  if (has("salary")) set("status", "Salarie")
  else if (has("pension")) set("status", "Retraite")
  if (has("serviceVouchers")) set("serviceVouchers", "Oui")
  if (has("pensionSavings")) set("pensionSaving", "Oui")
  if (has("otherCadastralIncome", "businessCadastralIncome", "businessRent")) set("hasOtherProperty", "Oui")
  if (has("commutingOther")) {
    toCheck.push({
      stepId: "otherIncome",
      message: "Vos trajets domicile-travail : indiquez s'il s'agit de transports en commun, qui sont exonérés en entier.",
    })
  }

  // Amounts and numbers of the household
  for (const [key, { codes, label }] of Object.entries(HOUSEHOLD_CODES)) {
    const value = total(codes)
    if (value === undefined) continue
    set(key as "children", value)
    const isMoney = key === "childcareCost" || key === "donations"
    const stepId = key === "childcareCost" ? "childcare" : key === "donations" ? "expenses" : "children"
    found.push({ label, value, unit: isMoney ? "€" : "nombre", person: null, stepId })
  }
  if (draft.childcareCost > 0) {
    set("childcare", "Oui")
    toCheck.push({ stepId: "childcare", message: "Indiquez le nombre de jours de garde." })
  }

  // Home. The payments are asked again, because the form does not give the year of the loan.
  const both = (codes: number[]) => codes.flatMap((code) => [code, code + PARTNER])
  const isFilled = (codes: number[]) => both(codes).filter((code) => values.has(code)).length > 0
  const ownHomeLoan = isFilled(OWN_HOME_LOAN_CODES)
  const otherHomeLoan = isFilled(OTHER_HOME_LOAN_CODES)
  const cadastralIncome = total(both([OWN_CADASTRAL_INCOME_CODE]))
  if (cadastralIncome !== undefined) set("ownCadastralIncome", cadastralIncome)
  if (ownHomeLoan || otherHomeLoan) {
    set("housingStatus", "ProprietaireAvecPret")
    set("hasMortgagePayments", "Oui")
    set("propertyUse", ownHomeLoan ? "HabitationPropreUnique" : "Autre")
    toCheck.push({
      stepId: "mortgage",
      message: "Indiquez l'année de votre prêt et les montants de votre attestation fiscale.",
    })
  }

  return { answers, found, toCheck, notUsed: [...values.keys()].filter((code) => !used.has(code)).concat(unsure) }
}
