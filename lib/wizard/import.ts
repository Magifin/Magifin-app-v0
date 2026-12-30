import {
  getAvailableSteps,
  receivedDividends,
  withDefaultAnswers,
  WIZARD_STEPS,
  type WizardAnswers,
} from "@/lib/wizard/answers"
import { isStepAnswered } from "@/lib/wizard/open-questions"
import { firstPerson, peopleOf } from "@/lib/wizard/people"
import { keepForYear, markChecked } from "@/lib/wizard/year-change"
import type { PersonFieldId } from "@/lib/wizard/person-fields"

/** Answers taken from a tax return, before and after the user has checked them */

export type HouseholdAmount = {
  [K in keyof WizardAnswers]: WizardAnswers[K] extends number | null ? K : never
}[keyof WizardAnswers]

/** Where an amount belongs in the answers */
export type AmountSlot = { person: "you" | "partner"; field: PersonFieldId } | { household: HouseholdAmount }

export interface ImportedAmount {
  label: string
  value: number
  unit: "€" | "titres" | "nombre" | "jours" | "année"
  slot: AmountSlot
  stepId: string
  /** Not on the tax form, so `value` is 0. The reason why Magifin asks for it. */
  missing?: string
  /** What the amount means, when it is not clear by itself */
  note?: string
  /** First and last declaration year that needs this amount */
  fromYear?: number
  untilYear?: number
}

export interface ImportedAnswers {
  /** Filing year of the document. Null when it does not say. */
  filingYear: number | null
  /** Choices only, such as the family situation. The amounts are in `amounts`. */
  choices: Partial<WizardAnswers>
  /** The choices in words */
  facts: { label: string; value: string; stepId: string }[]
  amounts: ImportedAmount[]
  /** Questions the document answers only in part, with the reason */
  toCheck: { stepId: string; message: string }[]
  /** Amounts of the document that Magifin does not use yet */
  notUsed: number[]
  /** How many values could not be read with certainty */
  unsure: number
  /** INS codes found in the addresses, by the browser. Only a suggestion. */
  municipalities?: string[]
}

/** A line of the screen "Is this correct?" */
export interface ReviewLine extends ImportedAmount {
  /** Amount of an earlier year, to fill in again */
  previous?: number
  /** What the simulation already says, when the document is added to one */
  existing?: number
  /** What will be used. Undefined when the user leaves it for later. */
  current: number | undefined
  /** An amount of an earlier year, filled in but not yet accepted. It is never used like this. */
  isToConfirm?: boolean
  /** The person does not know this missing amount yet. Magifin asks for it in the questionnaire. */
  isLater?: boolean
}

/** The document does not give this amount, and the person has not said anything about it yet */
export const isToComplete = (line: ReviewLine) => line.missing !== undefined && !line.current && !line.isLater

/** Usually the same from one year to the next. All other amounts change every year. */
const STABLE_STEPS = ["children", "otherProperty"]
const isStable = ({ stepId, slot }: ImportedAmount) =>
  STABLE_STEPS.includes(stepId) &&
  !("household" in slot && ["childrenUnderThree", "sharedChildrenUnderThree"].includes(slot.household))

/** A simulation that was already started, and the questions it has an answer to */
export interface StartedSimulation {
  answers: WizardAnswers
  answeredSteps: string[]
  /** Kept in the account, so another year needs a simulation of its own */
  isSaved: boolean
}

function existingAmount({ slot }: ImportedAmount, { answers }: StartedSimulation): number | undefined {
  if ("household" in slot) return answers[slot.household] || undefined
  const details = slot.person === "you" ? firstPerson(answers) : answers.partner
  return Number(details[slot.field]) || undefined
}

/**
 * An earlier return says what is probably still true. Its amounts are filled in for the user to confirm
 * or change, and never replace an amount that `started` already has.
 */
export function reviewLines(
  imported: ImportedAnswers,
  taxYear: number,
  started: StartedSimulation | null = null,
): ReviewLine[] {
  // Amounts of another year say nothing about this one
  const isOtherYear = started !== null && started.answers.taxYear !== null && started.answers.taxYear !== taxYear
  const isSameYear = imported.filingYear === taxYear
  const isNeeded = ({ fromYear = 0, untilYear = Infinity }: ImportedAmount) => taxYear >= fromYear && taxYear <= untilYear
  return imported.amounts.filter(isNeeded).map((amount) => {
    const existing = started && !isOtherYear ? existingAmount(amount, started) : undefined
    if (amount.missing) return { ...amount, current: existing }
    return isSameYear || isStable(amount)
      ? { ...amount, existing, current: amount.value }
      : {
          ...amount,
          existing,
          current: existing ?? amount.value,
          previous: amount.value,
          isToConfirm: existing === undefined,
        }
  })
}

/** Answers for another year stay, but the person checks them again when the document does not have them */
function toYear(started: StartedSimulation, taxYear: number): StartedSimulation {
  const { answers, answeredSteps } = started
  const { earlierAnswers } = answers
  if (answers.taxYear !== null && answers.taxYear !== taxYear) {
    return { ...started, answers: keepForYear(answers, answeredSteps, taxYear), answeredSteps: [] }
  }
  return { ...started, answeredSteps: answeredSteps.filter((id) => !earlierAnswers?.stepIds.includes(id)) }
}

/** The situation of an earlier year does not replace the one that was filled in for this year */
function withoutAnswered(choices: Partial<WizardAnswers>, { answers }: StartedSimulation): Partial<WizardAnswers> {
  const defaults = withDefaultAnswers({})
  return Object.fromEntries(
    Object.entries(choices).filter(([key]) => {
      const id = key as keyof WizardAnswers
      return JSON.stringify(answers[id]) === JSON.stringify(defaults[id])
    }),
  )
}

/**
 * The answers after the check, and the questions that are still open. The questions in `changed` are
 * asked again, with the old answer filled in. Answers of `started` stay where the document says nothing.
 * `municipality` is the one from the document, when the person saw it and did not correct it.
 */
export function confirmImport(
  imported: ImportedAnswers,
  taxYear: number,
  reviewed: ReviewLine[],
  changed: string[] = [],
  open: StartedSimulation | null = null,
  municipality: string | null = null,
) {
  const started = open && toYear(open, taxYear)
  const lines = reviewed.map((line) =>
    line.isToConfirm || (line.missing && !line.current) ? { ...line, current: undefined } : line,
  )
  const choices = started && imported.filingYear !== taxYear ? withoutAnswered(imported.choices, started) : imported.choices
  const answers = withDefaultAnswers({
    ...started?.answers,
    ...choices,
    you: { ...started?.answers.you, ...choices.you },
    partner: { ...started?.answers.partner, ...choices.partner },
    taxYear,
  })
  answers.municipality ??= changed.includes("municipality") ? null : municipality
  if (imported.filingYear !== taxYear) {
    answers.marriedThisYear = false
    // An earlier return does not say which part of the loan counts this year
    answers.declaredLoanCapital = null
  }
  const people = peopleOf(answers, (key, value) => {
    answers[key] = value
  })
  for (const { slot, current } of lines) {
    if (current === undefined) continue
    if ("household" in slot) answers[slot.household] = current
    else if (slot.person === "you") people.onYouChange(slot.field, current)
    else people.onPartnerChange(slot.field, current)
    // The tax return already has the taxed part of the dividends from abroad in this amount
    if ("field" in slot && slot.field === "investmentStandard" && current > 0) {
      if (slot.person === "you") people.onYouChange("foreignDividends", undefined)
      else people.onPartnerChange("foreignDividends", undefined)
    }
  }

  answers.hasDividends = receivedDividends(answers)

  const isFilledIn = (stepId: string) => lines.some((line) => line.stepId === stepId && (line.current ?? 0) > 0)
  if (isFilledIn("services")) answers.serviceVouchers = "Oui"
  if (isFilledIn("pension")) answers.pensionSaving = "Oui"
  if (isFilledIn("otherProperty")) answers.hasOtherProperty = "Oui"
  if (isFilledIn("childcare")) answers.childcare = "Oui"

  const available = getAvailableSteps(answers).map((step) => step.id)
  const importedSteps = available.filter((stepId) => {
    if (changed.includes(stepId) || imported.toCheck.some((check) => check.stepId === stepId)) return false
    const ofStep = lines.filter((line) => line.stepId === stepId)
    if (ofStep.some((line) => line.current === undefined)) return false
    // A tax return only shows dividends that were declared, not the ones that were forgotten
    if (stepId === "otherIncome" && answers.hasDividends === null) return false
    // The document never says that nothing else applies
    if (stepId === "activity" && !isStepAnswered(stepId, answers)) return false
    if (started?.answeredSteps.includes(stepId)) return true
    // Always asked: this is where people find what they forgot to declare
    if (stepId === "expenses") return false
    if (stepId === "municipality") return answers.municipality !== null
    return stepId === "taxYear" || imported.facts.some((fact) => fact.stepId === stepId) || ofStep.length > 0
  })
  answers.importedYear = imported.filingYear
  const isSettled = answers.municipality !== null || changed.includes("municipality")
  answers.documentMunicipalities = isSettled ? [] : (imported.municipalities ?? [])
  answers.importedSteps = importedSteps
  Object.assign(answers, markChecked(answers, importedSteps))
  answers.documentSteps = available.filter((stepId) =>
    lines.some((line) => line.stepId === stepId && line.value > 0 && line.current === line.value),
  )
  return { answers, openSteps: available.filter((stepId) => !importedSteps.includes(stepId)) }
}

export const stepTitle = (stepId: string) => WIZARD_STEPS.find((step) => step.id === stepId)?.title ?? ""
