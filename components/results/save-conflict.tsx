"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { buildResumeUrl } from "@/lib/resume-url"
import { saveDraftAsNew } from "@/lib/save-draft"
import { useWizard, wizardStore } from "@/lib/wizard-store"

/** Shown instead of overwriting a simulation that was changed in another tab */
export function SaveConflict({ onSolved }: { onSolved: () => void }) {
  const { hasUnsavedChanges } = useWizard()
  const hasOwnChanges = hasUnsavedChanges()
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const keepBoth = async () => {
    setIsSaving(true)
    setError(null)
    try {
      await saveDraftAsNew()
      onSolved()
    } catch (e) {
      setError((e as Error).message)
      setIsSaving(false)
    }
  }

  const openOther = () => {
    const id = wizardStore.getSnapshot().editingSimulationId
    // A full load, so the wizard drops the answers of this tab
    window.location.assign(id ? buildResumeUrl("taxYear", id) : "/dashboard/simulations")
  }

  return (
    <div role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-left">
      <p className="text-sm font-semibold text-foreground">Cette simulation a été modifiée ailleurs</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Elle a été sauvegardée dans un autre onglet ou sur un autre appareil. Rien n&apos;a été écrasé.
        {!hasOwnChanges && " Ouvrez la version la plus récente avant de continuer."}
      </p>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {hasOwnChanges && (
          <Button size="sm" onClick={keepBoth} disabled={isSaving}>
            Garder les deux versions
          </Button>
        )}
        <Button size="sm" variant={hasOwnChanges ? "outline" : "default"} onClick={openOther} disabled={isSaving}>
          Ouvrir l&apos;autre version
        </Button>
      </div>
    </div>
  )
}
