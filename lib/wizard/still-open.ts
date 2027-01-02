import { getIncompleteItems } from "@/lib/optimisations"
import { loanInsuranceEffect, type WizardAnswers } from "@/lib/wizard/answers"
import { isStepAnswered } from "@/lib/wizard/open-questions"

/**
 * What still needs an answer to count on a page, also when only an amount is missing.
 * The key changes once a question is answered: its missing amount is then asked too.
 */
export function getOpenSteps(stepIds: string[], answers: WizardAnswers): { stepId: string; key: string }[] {
  const incomplete = new Set(getIncompleteItems(answers).map(({ stepId }) => stepId))
  const lacksAmount = (id: string) => {
    if (incomplete.has(id)) return true
    if (id === "mortgage") {
      return answers.hasMortgagePayments === "Oui" && answers.mortgageInterest === null && answers.mortgageCapital === null
    }
    return (
      id === "mortgageInsurance" &&
      answers.mortgageInsuranceYesNo === "Oui" &&
      (answers.mortgageInsuranceCategory === null ||
        (answers.mortgageInsuranceCategory === "solde_restant_du" &&
          answers.mortgageInsuranceAnnualPremium === null &&
          loanInsuranceEffect(answers) === "counts"))
    )
  }
  return stepIds.flatMap((stepId) => {
    if (!isStepAnswered(stepId, answers)) return [{ stepId, key: stepId }]
    return lacksAmount(stepId) ? [{ stepId, key: `${stepId}-amount` }] : []
  })
}
