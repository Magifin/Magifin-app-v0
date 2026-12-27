import { bothHaveSalary, isCouple, type WizardAnswers } from "@/lib/wizard/answers"
import { firstPerson, peopleOf } from "@/lib/wizard/people"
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
  type PersonField,
  type PersonFieldId,
} from "@/lib/wizard/person-fields"

/** Yes or no for each person, stored as 1 or nothing */
export const CHOICE_FIELDS = new Set<PersonFieldId>(["publicServant", "secondaryActivity", "starter"])

/** The amounts each question asks for one person */
export const STEP_FIELDS: Record<string, PersonField[]> = {
  revenu: [...SALARY_FIELDS, PUBLIC_SERVANT_FIELD],
  activity: ACTIVITY_FIELDS,
  otherIncome: OTHER_INCOME_GROUPS.flatMap((group) => group.fields),
  services: [{ ...VOUCHERS_FIELD, label: "Titres-services" }],
  pension: [{ ...PENSION_FIELD, label: "Épargne pension" }],
  otherProperty: PROPERTY_FIELDS,
  expenses: [...EXPENSE_FIELDS, ...OTHER_EXPENSE_FIELDS],
}

/** Amounts of the household. `empty` is what the questionnaire keeps for an empty box. */
const HOUSEHOLD_AMOUNTS = {
  childcareCost: { stepId: "childcare", unit: "€", empty: 0, help: "Le total payé dans l'année, pour tous les enfants." },
  childcareDays: { stepId: "childcare", unit: "jours", empty: 0, help: "Additionnez les jours de chaque enfant. Ils figurent sur vos attestations fiscales." },
  mortgageInterest: { stepId: "mortgage", unit: "€", empty: null, help: undefined },
  mortgageCapital: { stepId: "mortgage", unit: "€", empty: null, help: undefined },
  mortgageAmount: { stepId: "mortgage", unit: "€", empty: null, help: undefined },
  ownCadastralIncome: { stepId: "mortgage", unit: "€", empty: null, help: "Montant non indexé." },
  mortgageInsuranceAnnualPremium: { stepId: "mortgageInsurance", unit: "€", empty: null, help: undefined },
  donations: { stepId: "expenses", unit: "€", empty: 0, help: "Le total des attestations d'au moins 40 €." },
} as const

export type HouseholdAmountId = keyof typeof HOUSEHOLD_AMOUNTS
export type AmountId = PersonFieldId | HouseholdAmountId

const isHousehold = (id: AmountId): id is HouseholdAmountId => id in HOUSEHOLD_AMOUNTS

export interface AmountBox {
  /** Missing for an amount of the household */
  person?: "you" | "partner"
  value: number | undefined
}

/** Saves new amounts of a declaration. Fails with a message that can be shown. */
export type EditAmount = (id: AmountId, boxes: AmountBox[]) => Promise<void>

/** An amount that can be changed on the page itself, without going back to the question */
export interface AmountEdit {
  id: AmountId
  unit: string
  help?: string
  boxes: AmountBox[]
}

/** Null for a choice: it can change which questions are asked, so the questionnaire has to follow */
export function amountEdit(answers: WizardAnswers, id: AmountId): AmountEdit | null {
  if (isHousehold(id)) {
    const { unit, help } = HOUSEHOLD_AMOUNTS[id]
    return { id, unit, help, boxes: [{ value: answers[id] || undefined }] }
  }
  const [stepId, fields] = Object.entries(STEP_FIELDS).find(([, fields]) => fields.some((f) => f.id === id)) ?? []
  const field = fields?.find((f) => f.id === id)
  if (!field || field.options || CHOICE_FIELDS.has(id)) return null

  const boxes: AmountBox[] = [{ person: "you", value: firstPerson(answers)[id] }]
  // The page about the salary only asks the partner when both have one
  if (isCouple(answers) && (stepId !== "revenu" || bothHaveSalary(answers))) {
    boxes.push({ person: "partner", value: answers.partner[id] })
  }
  const detailsOf = ({ person }: AmountBox) => (person === "partner" ? answers.partner : firstPerson(answers))
  return {
    id,
    unit: field.unit ?? "€",
    help: field.help,
    boxes: boxes.filter((box) => !field.onlyWith || (detailsOf(box)[field.onlyWith] ?? 0) > 0),
  }
}

/** The answers with the new amounts, exactly as the questionnaire would keep them */
export function applyAmounts(answers: WizardAnswers, id: AmountId, boxes: AmountBox[]): WizardAnswers {
  let next = answers
  const set = <K extends keyof WizardAnswers>(key: K, value: WizardAnswers[K]) => {
    next = { ...next, [key]: value }
  }
  let stepId: string | undefined
  if (isHousehold(id)) {
    stepId = HOUSEHOLD_AMOUNTS[id].stepId
    set(id, boxes[0]?.value ?? HOUSEHOLD_AMOUNTS[id].empty)
  } else {
    stepId = Object.keys(STEP_FIELDS).find((step) => STEP_FIELDS[step].some((field) => field.id === id))
    for (const { person, value } of boxes) {
      const people = peopleOf(next, set)
      if (person === "partner") people.onPartnerChange(id, value)
      else people.onYouChange(id, value)
    }
  }
  // Typed by hand now, so no longer shown as read in a document
  return { ...next, documentSteps: next.documentSteps.filter((step) => step !== stepId) }
}

/** The amount behind an incomplete item. Null when the question asks more than one amount. */
export function amountOfIncompleteItem(answers: WizardAnswers, itemId: string): AmountId | null {
  if (itemId === "childcare") return answers.childcareCost ? "childcareDays" : "childcareCost"
  return INCOMPLETE_AMOUNTS[itemId] ?? null
}

const INCOMPLETE_AMOUNTS: Record<string, AmountId> = {
  tax_withheld: "taxWithheld",
  social_contribution: "socialContributionWithheld",
  director_contribution: "directorContributionWithheld",
  dividends: "dividendTaxWithheld",
  service_vouchers: "serviceVouchers",
  pension: "pensionSavings",
  mortgage_amount: "mortgageAmount",
  own_cadastral_income: "ownCadastralIncome",
  mortgage_insurance: "mortgageInsuranceAnnualPremium",
}
