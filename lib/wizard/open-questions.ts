import { hasIncome } from "@/lib/fiscal/belgium/household/from-wizard"
import { getIncompleteItems } from "@/lib/optimisations"
import { getAvailableSteps, isCouple, receivedDividends, type WizardAnswers, type WizardStep } from "@/lib/wizard/answers"
import { needsDirectorStatus } from "@/lib/wizard/person-fields"

/** There is no result without these, when the question applies */
const REQUIRED_STEPS = ["taxYear", "region", "municipality", "status", "situation", "revenu", "activity"]

/** Nothing to fill in is a valid answer here, so only opening the question shows that it was read */
const OPTIONAL_STEPS = ["children", "expenses"]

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
    case "revenu": // A pension or another income can still follow in the next step
      return true
    case "activity":
      return (
        (answers.status !== "Independant" || answers.alsoSalary !== null) &&
        !needsDirectorStatus(answers.you) &&
        !(isCouple(answers) && needsDirectorStatus(answers.partner))
      )
    case "otherIncome":
      return receivedDividends(answers) !== null && (hasIncome(answers) || answers.noIncome)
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
      return OPTIONAL_STEPS.includes(stepId)
  }
}

/** How many questions still come before the first result. The question on the screen counts once it is answered. */
export function countBeforeResult(answers: WizardAnswers, completedStepIds: string[], currentStepId: string): number {
  return getAvailableSteps(answers).filter(
    ({ id }) =>
      REQUIRED_STEPS.includes(id) &&
      !(isStepAnswered(id, answers) && (completedStepIds.includes(id) || id === currentStepId)),
  ).length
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
      (OPTIONAL_STEPS.includes(id) && completedStepIds !== undefined && !completedStepIds.includes(id)),
  )
}
