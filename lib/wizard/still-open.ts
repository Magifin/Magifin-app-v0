import { getIncompleteItems } from "@/lib/optimisations"
import { loanInsuranceEffect, type WizardAnswers } from "@/lib/wizard/answers"
import { isStepAnswered } from "@/lib/wizard/open-questions"

/** The first question of a page that still needs an answer to count, also when only its amount is missing */
export function getOpenStep(stepIds: string[], answers: WizardAnswers): string | undefined {
  const incomplete = new Set(getIncompleteItems(answers).map(({ stepId }) => stepId))
  return stepIds.find((id) => {
    if (!isStepAnswered(id, answers) || incomplete.has(id)) return true
    if (id === "mortgage") {
      return answers.hasMortgagePayments === "Oui" && answers.mortgageInterest === null && answers.mortgageCapital === null
    }
    if (id === "mortgageInsurance") {
      return (
        answers.mortgageInsuranceYesNo === "Oui" &&
        (answers.mortgageInsuranceCategory === null ||
          (answers.mortgageInsuranceCategory === "solde_restant_du" &&
            answers.mortgageInsuranceAnnualPremium === null &&
            loanInsuranceEffect(answers) === "counts"))
      )
    }
    return false
  })
}
