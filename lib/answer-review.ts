import { amountEdit, amountOfIncompleteItem, type AmountEdit } from "@/lib/answer-edit"
import { listAnswers, type AnswerLine } from "@/lib/answer-summary"
import { getIncompleteItems } from "@/lib/optimisations"
import { getAvailableSteps, isCouple, receivedDividends, type WizardAnswers } from "@/lib/wizard/answers"
import { firstPerson, isWithheldAboveSalary } from "@/lib/wizard/people"

export interface ReviewRow {
  stepId: string
  name: string
  /** One value for the household, or one for each person. Null: this person has none. */
  value?: string
  you?: string | null
  partner?: string | null
  /** People whose amount is still needed */
  missingFor?: ("you" | "partner")[]
  /** "none": answered with no. "missing": the amount is still needed. */
  state: "filled" | "none" | "missing"
  isFromDocument: boolean
  /** The boxes to change it on the page. Null: only in the questionnaire. */
  edit: AmountEdit | null
  /** Why a missing amount matters, or what looks wrong */
  note?: string
}

export interface ReviewTopic {
  title: string
  hasColumns: boolean
  /** Where the answers come from, when it is the same for the whole topic */
  source: string | null
  rows: ReviewRow[]
}

const TOPICS: { title: string; stepIds: string[] }[] = [
  { title: "Votre situation", stepIds: ["taxYear", "region", "municipality", "status", "situation"] },
  { title: "Personnes à charge", stepIds: ["children", "childcare"] },
  { title: "Vos revenus", stepIds: ["revenu", "activity", "otherIncome"] },
  {
    title: "Votre logement",
    stepIds: ["housing", "propertyUse", "mortgage", "mortgageInsurance", "otherProperty"],
  },
  { title: "Vos dépenses", stepIds: ["services", "pension", "expenses"] },
]

/** Questions answered with no. People see what they left out, not only what they filled in. */
const NO_ANSWERS: { stepId: string; name: string; value: string; isNo: (a: WizardAnswers) => boolean }[] = [
  { stepId: "otherIncome", name: "Dividendes d'actions", value: "Non", isNo: (a) => receivedDividends(a) === "Non" },
  { stepId: "children", name: "Personnes à charge", value: "Aucune", isNo: () => true },
  { stepId: "childcare", name: "Frais de garde", value: "Non", isNo: (a) => a.childcare === "Non" },
  { stepId: "services", name: "Titres-services", value: "Non", isNo: (a) => a.serviceVouchers === "Non" },
  { stepId: "pension", name: "Épargne pension", value: "Non", isNo: (a) => a.pensionSaving === "Non" },
  { stepId: "mortgage", name: "Prêt remboursé", value: "Non", isNo: (a) => a.hasMortgagePayments === "Non" },
  {
    stepId: "mortgageInsurance",
    name: "Assurance liée au prêt",
    value: "Non",
    isNo: (a) => a.mortgageInsuranceYesNo === "Non",
  },
  { stepId: "otherProperty", name: "Autres biens immobiliers", value: "Non", isNo: (a) => a.hasOtherProperty === "Non" },
  { stepId: "expenses", name: "Dons et autres dépenses", value: "Aucun", isNo: () => true },
]

const FROM_DOCUMENT = "Lu dans vos documents"

function toRows(lines: AnswerLine[], answers: WizardAnswers): ReviewRow[] {
  const people = isCouple(answers) ? [firstPerson(answers), answers.partner] : [firstPerson(answers)]
  const rows: ReviewRow[] = []
  for (const { stepId, name, person, value, isFromDocument, amountId } of lines) {
    const base = {
      stepId,
      name,
      isFromDocument,
      state: "filled" as const,
      edit: amountId ? amountEdit(answers, amountId) : null,
      ...(amountId === "taxWithheld" &&
        people.some(isWithheldAboveSalary) && {
          note: "L'impôt retenu est plus élevé que le salaire. Vérifiez ces deux montants.",
        }),
    }
    if (people.length === 1 || !person) {
      rows.push({ ...base, value })
      continue
    }
    const other = rows.find((row) => row.stepId === stepId && row.name === name && row.value === undefined)
    if (other) other[person] = value
    else rows.push({ ...base, you: null, partner: null, [person]: value })
  }
  return rows
}

/** Everything someone declares, by topic, to read again before filling in the official form */
export function reviewAnswers(answers: WizardAnswers, municipality?: string): ReviewTopic[] {
  const steps = getAvailableSteps(answers).map(({ id }) => id)
  const filled = toRows(listAnswers(answers, municipality), answers)
  const missing = getIncompleteItems(answers).flatMap(({ id, stepId, name, reason, missingFor }): ReviewRow[] => {
    const amountId = amountOfIncompleteItem(answers, id)
    const edit = amountId && amountEdit(answers, amountId)
    // One line for a couple, also when only one of the two amounts is known
    const known = missingFor && filled.find((row) => row.value === undefined && row.edit?.id === amountId)
    if (known) {
      Object.assign(known, { missingFor, note: reason })
      return []
    }
    const base = { stepId, isFromDocument: false, edit, note: reason, state: "missing" as const }
    if (missingFor && isCouple(answers)) return [{ ...base, name, you: null, partner: null, missingFor }]
    return [{ ...base, name: amountId === "childcareDays" ? "Jours de garde" : name, value: "À compléter" }]
  })
  const rowsOf = (stepId: string): ReviewRow[] => {
    const known = [...filled, ...missing].filter((row) => row.stepId === stepId)
    const none = NO_ANSWERS.filter(
      (item) => item.stepId === stepId && item.isNo(answers) && (item.value === "Non" || known.length === 0),
    ).map(({ name, value }): ReviewRow => ({ stepId, name, value, state: "none", isFromDocument: false, edit: null }))
    return [...known, ...none]
  }
  return TOPICS.map(({ title, stepIds }) => {
    const rows = stepIds.filter((id) => steps.includes(id)).flatMap(rowsOf)
    const read = rows.filter((row) => row.isFromDocument).length
    const typed = rows.filter((row) => row.state === "filled" && !row.isFromDocument).length
    return {
      title,
      hasColumns: rows.some((row) => row.value === undefined),
      source: read === 0 ? "Écrit par vous" : typed === 0 ? FROM_DOCUMENT : null,
      rows,
    }
  }).filter(({ rows }) => rows.length > 0)
}
