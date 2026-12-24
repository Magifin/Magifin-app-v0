import {
  getAvailableSteps,
  withDefaultAnswers,
  WIZARD_STEPS,
  type WizardAnswers,
} from "@/lib/wizard/answers"
import { peopleOf } from "@/lib/wizard/people"
import type { PersonFieldId } from "@/lib/wizard/person-fields"

/** Answers taken from a tax return, before and after the user has checked them */

export type HouseholdAmount = {
  [K in keyof WizardAnswers]: WizardAnswers[K] extends number ? K : never
}[keyof WizardAnswers]

/** Where an amount belongs in the answers */
export type AmountSlot = { person: "you" | "partner"; field: PersonFieldId } | { household: HouseholdAmount }

export interface ImportedAmount {
  label: string
  value: number
  unit: "€" | "titres" | "nombre"
  slot: AmountSlot
  stepId: string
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
}

/** A line of the screen "Is this correct?" */
export interface ReviewLine extends ImportedAmount {
  /** Amount of an earlier year, to fill in again */
  previous?: number
  /** What will be used. Undefined while it is still to be filled in. */
  current: number | undefined
}

/** Usually the same from one year to the next. All other amounts change every year. */
const STABLE_STEPS = ["children", "otherProperty"]
const isStable = ({ stepId, slot }: ImportedAmount) =>
  STABLE_STEPS.includes(stepId) &&
  !("household" in slot && ["childrenUnderThree", "sharedChildrenUnderThree"].includes(slot.household))

/** An earlier return says what is probably still true. Its amounts are only shown as a reminder. */
export function reviewLines(imported: ImportedAnswers, taxYear: number): ReviewLine[] {
  const isSameYear = imported.filingYear === taxYear
  return imported.amounts.map((amount) =>
    isSameYear || isStable(amount)
      ? { ...amount, current: amount.value }
      : { ...amount, current: undefined, previous: amount.value },
  )
}

/**
 * The answers after the check, and the questions that are still open. The questions in `changed` are
 * asked again, with the old answer filled in.
 */
export function confirmImport(
  imported: ImportedAnswers,
  taxYear: number,
  lines: ReviewLine[],
  changed: string[] = [],
) {
  const answers = withDefaultAnswers({ ...imported.choices, taxYear })
  if (imported.filingYear !== taxYear) answers.marriedThisYear = false
  const people = peopleOf(answers, (key, value) => {
    answers[key] = value
  })
  for (const { slot, current } of lines) {
    if (current === undefined) continue
    if ("household" in slot) answers[slot.household] = current
    else if (slot.person === "you") people.onYouChange(slot.field, current)
    else people.onPartnerChange(slot.field, current)
  }

  const isFilledIn = (stepId: string) => lines.some((line) => line.stepId === stepId && (line.current ?? 0) > 0)
  if (isFilledIn("services")) answers.serviceVouchers = "Oui"
  if (isFilledIn("pension")) answers.pensionSaving = "Oui"
  if (isFilledIn("otherProperty")) answers.hasOtherProperty = "Oui"
  if (isFilledIn("childcare")) answers.childcare = "Oui"

  const available = getAvailableSteps(answers).map((step) => step.id)
  const importedSteps = available.filter((stepId) => {
    // Always asked: this is where people find what they forgot to declare
    if (stepId === "expenses" || changed.includes(stepId) || imported.toCheck.some((check) => check.stepId === stepId)) return false
    const ofStep = lines.filter((line) => line.stepId === stepId)
    const isAnswered = stepId === "taxYear" || imported.facts.some((fact) => fact.stepId === stepId) || ofStep.length > 0
    return isAnswered && ofStep.every((line) => line.current !== undefined)
  })
  answers.importedYear = imported.filingYear
  answers.importedSteps = importedSteps
  return { answers, openSteps: available.filter((stepId) => !importedSteps.includes(stepId)) }
}

/** After an import, the questions it answered are skipped */
export function nextOpenStepId(currentStepId: string, answers: WizardAnswers): string | null {
  const steps = getAvailableSteps(answers).map((step) => step.id)
  return steps.slice(steps.indexOf(currentStepId) + 1).find((id) => !answers.importedSteps.includes(id)) ?? null
}

export const stepTitle = (stepId: string) => WIZARD_STEPS.find((step) => step.id === stepId)?.title ?? ""
