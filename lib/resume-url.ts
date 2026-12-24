import { getAvailableSteps, type WizardAnswers } from "@/lib/wizard-store"

/** Opens the wizard at one question, with these answers. Every step stays reachable, and so do the results. */
export function buildResumeUrl(stepId: string, answers: WizardAnswers, simulationId?: string): string {
  const params = new URLSearchParams({
    resume: btoa(
      JSON.stringify({
        answers,
        currentStepId: stepId,
        completedStepIds: getAvailableSteps(answers).map((step) => step.id),
      }),
    ),
  })
  if (simulationId) params.append("simulationId", simulationId)
  return `/wizard?${params.toString()}`
}
