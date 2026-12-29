import { useEffect, useState } from "react"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { buildResumeUrl } from "@/lib/resume-url"
import { countBeforeResult } from "@/lib/wizard/pages"
import { getAvailableSteps, useWizard, wizardStore } from "@/lib/wizard-store"

export interface StartedDraft {
  title: string
  text: string
  /** The results once they were opened, else the question where someone stopped */
  resumeUrl: string
  resumeLabel: string
  /** Changes to a saved simulation, not a new one */
  isChange: boolean
}

/** The answers in this browser that are not saved yet, in words. Null without any. */
export function useStartedDraft(): StartedDraft | null {
  const { state, hasUnsavedChanges } = useWizard()
  const [isHydrated, setIsHydrated] = useState(false)
  useEffect(() => {
    wizardStore.hydrate()
    setIsHydrated(true)
  }, [])
  if (!isHydrated || !hasUnsavedChanges()) return null

  const { answers, completedStepIds, currentStepId, editingSimulationId, resultOpened } = state
  // Every question was answered or skipped, but the tax cannot be calculated yet. Nothing is saved until then.
  const isFinished = getAvailableSteps(answers).every((step) => completedStepIds.includes(step.id))
  const mapping = isFinished ? mapWizardAnswers(answers) : null
  const missing = mapping?.status === "incomplete" ? mapping.message : null
  const before = countBeforeResult(answers, completedStepIds, currentStepId)
  const isChange = editingSimulationId !== null
  const kept = "Vos réponses sont gardées sur cet appareil."

  return {
    title: isChange
      ? "Vos changements ne sont pas encore sauvegardés"
      : answers.taxYear
        ? `Votre déclaration fiscale ${answers.taxYear} est commencée`
        : "Votre simulation est commencée",
    text: missing
      ? `Il manque une réponse pour calculer votre résultat. ${missing}`
      : before > 0
        ? `Encore ${before} question${before > 1 ? "s" : ""} avant votre premier résultat. ${kept}`
        : kept,
    resumeUrl: resultOpened || missing ? "/results" : buildResumeUrl(),
    resumeLabel: isChange ? "Reprendre mes changements" : "Continuer ma déclaration fiscale",
    isChange,
  }
}
