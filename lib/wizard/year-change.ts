import { hasIncome } from "@/lib/fiscal/belgium/household/from-wizard"
import { getAvailableSteps, type WizardAnswers } from "@/lib/wizard/answers"
import { isFilledIn, isOptional, isStepAnswered } from "@/lib/wizard/open-questions"
import { firstPerson } from "@/lib/wizard/people"

/*
 * Every amount belongs to one year. When someone chooses another declaration year, the amounts they already gave
 * stay the ones of the earlier year until they have checked them.
 */

/** These are on the same screen as the year, so the person sees them while choosing */
const PLACE_STEPS = ["taxYear", "region", "municipality"]

/** Anything that belongs to one year was filled in */
export function hasAmounts(answers: WizardAnswers): boolean {
  const amounts = [
    ...Object.values(firstPerson(answers)),
    ...Object.values(answers.partner),
    answers.childcareCost,
    answers.donations,
    answers.mortgageInterest,
    answers.mortgageCapital,
    answers.mortgageInsuranceAnnualPremium,
  ]
  return hasIncome(answers) || amounts.some((amount) => typeof amount === "number" && amount > 0)
}

/** The questions with an answer that can be different in another year */
function answeredSteps(answers: WizardAnswers, completedStepIds: string[]): string[] {
  const opened = [...completedStepIds, ...answers.importedSteps]
  return getAvailableSteps(answers)
    .map(({ id }) => id)
    .filter(
      (id) =>
        !PLACE_STEPS.includes(id) &&
        // An amount counts by itself: a document can fill one in on a question that nobody opened yet
        (isFilledIn(id, answers) || (isOptional(id) ? opened.includes(id) : isStepAnswered(id, answers))),
    )
}

/** The income year of the amounts, or null without any. After a change of year they are still the earlier ones. */
export function amountsYear(answers: WizardAnswers, completedStepIds: string[]): number | null {
  const { taxYear, earlierAnswers } = answers
  if (!taxYear || !hasAmounts(answers)) return null
  const isUntouched =
    earlierAnswers && answeredSteps(answers, completedStepIds).every((id) => earlierAnswers.stepIds.includes(id))
  return isUntouched ? earlierAnswers.incomeYear : taxYear - 1
}

/** The same answers for another declaration year. The person checks each of them before there is a result. */
export function keepForYear(answers: WizardAnswers, completedStepIds: string[], taxYear: number): WizardAnswers {
  const incomeYear = amountsYear(answers, completedStepIds)
  const isBack = incomeYear === null || incomeYear === taxYear - 1
  return {
    ...answers,
    taxYear,
    earlierAnswers: isBack ? null : { incomeYear, stepIds: answeredSteps(answers, completedStepIds) },
    ...(!isBack && {
      // True for one year only
      marriedThisYear: false,
      declaredLoanCapital: null,
      salaryEstimates: {},
      // The document says nothing about this year
      importedYear: null,
      importedSteps: [],
      documentSteps: [],
      readCertificates: [],
    }),
  }
}

/** The questions of this page were checked for the year that is chosen now */
export function markChecked(answers: WizardAnswers, stepIds: string[]): WizardAnswers {
  if (!answers.earlierAnswers) return answers
  const left = answers.earlierAnswers.stepIds.filter((id) => !stepIds.includes(id))
  return { ...answers, earlierAnswers: left.length ? { ...answers.earlierAnswers, stepIds: left } : null }
}
