import { STEP_FIELDS } from "@/lib/answer-edit"
import { hasIncome } from "@/lib/fiscal/belgium/household/from-wizard"
import { getIncompleteItems } from "@/lib/optimisations"
import { getAvailableSteps, getUncoveredCases, isCouple, receivedDividends, type WizardAnswers, type WizardStep } from "@/lib/wizard/answers"
import { firstPerson } from "@/lib/wizard/people"
import { needsDirectorStatus } from "@/lib/wizard/person-fields"

/** There is no result without these, when the question applies */
const REQUIRED_STEPS = ["taxYear", "region", "municipality", "status", "situation", "revenu", "activity"]

/** Nothing to fill in is a valid answer here, so only opening the question shows that it was read */
const OPTIONAL_STEPS = ["children", "expenses"]

export const isOptional = (stepId: string) => OPTIONAL_STEPS.includes(stepId)

/** For someone who is retired, the income is on the page with the pension */
export const isRequired = (stepId: string, answers: WizardAnswers) =>
  REQUIRED_STEPS.includes(stepId) ||
  (stepId === "otherIncome" && answers.status === "Retraite" && !hasIncome(answers) && !answers.noIncome)

/** Whether a question has an answer. An optional one always has. */
export function isStepAnswered(stepId: string, answers: WizardAnswers): boolean {
  switch (stepId) {
    case "taxYear":
      return answers.taxYear !== null
    case "region":
      return answers.region !== null
    case "municipality":
      return answers.municipality !== null
    case "status":
      return answers.status !== null
    case "situation":
      return answers.householdSituation !== null
    case "revenu": // Another income can still follow. Someone who is retired was already asked for the pension.
      return answers.status !== "Retraite" || hasIncome(answers) || answers.noIncome || answers.alsoSelfEmployed
    case "activity":
      return (
        getUncoveredCases(answers) !== null &&
        (answers.status !== "Independant" || answers.alsoSalary !== null) &&
        !needsDirectorStatus(answers.you) &&
        !(isCouple(answers) && needsDirectorStatus(answers.partner))
      )
    case "otherIncome":
      return (
        receivedDividends(answers) !== null &&
        (hasIncome(answers) || answers.noIncome || answers.status === "Retraite")
      )
    case "childcare":
      return answers.childcare !== null
    case "services":
      return answers.serviceVouchers !== null
    case "pension":
      return answers.pensionSaving !== null
    case "housing":
      return answers.housingStatus !== null
    case "propertyUse":
      return answers.propertyUse !== null
    case "otherProperty":
      return answers.hasOtherProperty !== null
    case "mortgage":
      return answers.hasMortgagePayments !== null
    case "mortgageInsurance":
      return answers.mortgageInsuranceYesNo !== null
    default:
      return isOptional(stepId)
  }
}

/** Something is filled in on this question, also when another part of it has no answer yet */
export function isFilledIn(stepId: string, answers: WizardAnswers): boolean {
  const people = [firstPerson(answers), ...(isCouple(answers) ? [answers.partner] : [])]
  return (
    (STEP_FIELDS[stepId] ?? []).some(({ id }) => people.some((details) => details[id] !== undefined)) ||
    (stepId === "expenses" && answers.donations > 0)
  )
}

/** The question to open for someone who wants to go on: the first one without an answer */
export function getFirstOpenStepId(answers: WizardAnswers, completedStepIds: string[]): string | undefined {
  return getSkippedSteps(answers, completedStepIds)[0]?.id ?? getIncompleteItems(answers)[0]?.stepId
}

/**
 * The questions someone skipped on the way to the result. `completedStepIds` also finds the optional ones that were
 * never opened. A saved simulation does not know that.
 */
export function getSkippedSteps(answers: WizardAnswers, completedStepIds?: string[]): WizardStep[] {
  return getAvailableSteps(answers).filter(
    ({ id }) =>
      !isStepAnswered(id, answers) ||
      (isOptional(id) && completedStepIds !== undefined && !completedStepIds.includes(id)),
  )
}
