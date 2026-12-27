"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, PenLine } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { IconCircle } from "@/components/ui/icon-circle"
import { useIsSavingDraft } from "@/components/dashboard/draft-saver"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { buildResumeUrl } from "@/lib/resume-url"
import { countBeforeResult } from "@/lib/wizard/pages"
import { getAvailableSteps, useWizard, wizardStore } from "@/lib/wizard-store"

/**
 * Reusable banner component that displays ONLY when there's a real unsaved draft.
 * 
 * CANONICAL RULES:
 * - Shows ONLY if user has entered data AND it hasn't been saved yet (hasUnsavedChanges)
 * - Does NOT show for previously saved simulations (unless user made changes since)
 * - Resume logic: routes to /results if already reached results, else /wizard with full state encoded
 */
export function UnsavedSimulationBanner() {
  const { state, hasUnsavedChanges, resetWizard } = useWizard()
  const isSaving = useIsSavingDraft()
  const [isHydrated, setIsHydrated] = useState(false)
  const [isDismissed, setIsDismissed] = useState(false)

  // Hydrate wizard state from localStorage on mount
  // This allows the banner to detect unsaved drafts
  useEffect(() => {
    wizardStore.hydrate()
    setIsHydrated(true)
  }, [])

  // Only show banner if there's a REAL unsaved draft and it hasn't been dismissed
  const hasUnsavedDraft = isHydrated && hasUnsavedChanges() && !isDismissed && !isSaving

  if (!hasUnsavedDraft) {
    return null
  }

  const handleDismiss = () => {
    // Completely discard the draft
    resetWizard()
    // Mark as dismissed so it doesn't reappear until a new draft is created
    setIsDismissed(true)
  }

  // Every question was answered or skipped, but the tax cannot be calculated yet. Nothing is saved until then.
  const isFinished = getAvailableSteps(state.answers).every((step) => state.completedStepIds.includes(step.id))
  const mapping = isFinished ? mapWizardAnswers(state.answers) : null
  const missing = mapping?.status === "incomplete" ? mapping.message : null
  const resumeHref = state.resultOpened || missing ? "/results" : buildResumeUrl()

  const { taxYear } = state.answers
  const isChange = state.editingSimulationId !== null
  const before = countBeforeResult(state.answers, state.completedStepIds, state.currentStepId)
  const title = isChange
    ? "Vos changements ne sont pas encore sauvegardés"
    : taxYear
      ? `Votre déclaration ${taxYear} est commencée`
      : "Votre simulation est commencée"

  return (
    <section className="mb-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-5 rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="flex min-w-0 flex-1 basis-80 items-center gap-4">
        <IconCircle icon={PenLine} tone="todo" />
        <div>
          <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">{title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {missing
              ? `Il manque une réponse pour calculer votre résultat. ${missing}`
              : `${before > 0 ? `Encore ${before} question${before > 1 ? "s" : ""} avant votre premier résultat. ` : ""}Vos réponses sont gardées sur cet appareil.`}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap-reverse gap-3">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline">Supprimer</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{isChange ? "Supprimer vos changements ?" : "Supprimer vos réponses ?"}</AlertDialogTitle>
              <AlertDialogDescription>
                {isChange
                  ? "Votre simulation sauvegardée reste comme elle était."
                  : "Cette simulation n'est pas sauvegardée. Vous devrez recommencer."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Garder</AlertDialogCancel>
              <AlertDialogAction onClick={handleDismiss}>Supprimer</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <Button asChild>
          <Link href={resumeHref}>
            {isChange ? "Reprendre mes changements" : "Continuer ma déclaration"}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </Button>
      </div>
    </section>
  )
}
