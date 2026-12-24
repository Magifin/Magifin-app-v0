import type { WizardAnswers } from "@/lib/wizard-store"

/** Opens the wizard at one question, with these answers */
export function buildResumeUrl(stepId: string, answers: WizardAnswers, simulationId?: string): string {
  const params = new URLSearchParams({
    resume: btoa(JSON.stringify({ answers, currentStepId: stepId })),
  })
  if (simulationId) params.append("simulationId", simulationId)
  return `/wizard?${params.toString()}`
}
