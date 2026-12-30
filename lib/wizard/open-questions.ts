import { STEP_FIELDS } from "@/lib/answer-edit"
import { hasIncome } from "@/lib/fiscal/belgium/household/from-wizard"
import { getIncompleteItems } from "@/lib/optimisations"
import { getAvailableSteps, getMainTopic, getUncoveredCases, isCouple, receivedDividends, type WizardAnswers, type WizardStep } from "@/lib/wizard/answers"
import { firstPerson } from "@/lib/wizard/people"
import { ACTIVITY_KINDS, needsDirectorStatus, type PersonFieldId } from "@/lib/wizard/person-fields"

/** There is no result without these, when the question applies */
const REQUIRED_STEPS = ["taxYear", "region", "municipality", "status", "situation", "revenu", "activity"]

/** Nothing to fill in is a valid answer here, so only opening the question shows that it was read */
const OPTIONAL_STEPS = ["children", "expenses"]

export const isOptional = (stepId: string) => OPTIONAL_STEPS.includes(stepId)

/** For someone with a pension or a benefit, the income is on the page with the other incomes */
export const isRequired = (stepId: string, answers: WizardAnswers) =>
  REQUIRED_STEPS.includes(stepId) ||
  (stepId === "otherIncome" && getMainTopic(answers) !== null && !hasIncome(answers) && !answers.noIncome)

/**
 * The income of every activity that applies: the ones with an amount, and the ones just ticked. A 0 is an answer.
 * Null: no activity is chosen at all.
 */
export function getMissingActivityIncome(answers: WizardAnswers, ticked: string[] = []): PersonFieldId[] | null {
  const people = [firstPerson(answers), ...(isCouple(answers) ? [answers.partner] : [])]
  const isFilled = (id: PersonFieldId) => people.some((details) => details[id] !== undefined)
  const kinds = ACTIVITY_KINDS.filter(
    ({ id, isHelper, fields }) =>
      (isCouple(answers) || !isHelper) && (ticked.includes(id) || fields.some((field) => isFilled(field.id))),
  )
  if (kinds.length === 0) return null
  return kinds.map(({ fields }) => fields[0].id).filter((id) => !isFilled(id))
}

/** Nothing on the page about the salary, and no pension, benefit or other income that explains it */
export const isSalaryMissing = (answers: WizardAnswers) =>
  getMainTopic(answers) === null &&
  !answers.noIncome &&
  !hasIncome({ ...answers, status: "Salarie", alsoSelfEmployed: false })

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
    case "revenu": // For someone self-employed, the main income is on the page about the activity
      return answers.status === "Independant" || hasIncome(answers) || answers.noIncome || answers.alsoSelfEmployed
    case "activity":
      return (
        (answers.noIncome || getMissingActivityIncome(answers)?.length === 0) &&
        getUncoveredCases(answers) !== null &&
        (answers.status !== "Independant" || answers.alsoSalary !== null) &&
        !needsDirectorStatus(answers.you) &&
        !(isCouple(answers) && needsDirectorStatus(answers.partner))
      )
    case "otherIncome":
      return (
        receivedDividends(answers) !== null &&
        (hasIncome(answers) || answers.noIncome || getMainTopic(answers) !== null)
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
