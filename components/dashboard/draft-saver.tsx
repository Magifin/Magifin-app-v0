"use client"

import { Fragment, createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { useAuth } from "@/lib/auth-context"
import { isFinishedNewDraft, saveDraft } from "@/lib/save-draft"
import { wizardStore } from "@/lib/wizard-store"

const SavingContext = createContext(false)

/** True while a finished draft is being saved */
export const useIsSavingDraft = () => useContext(SavingContext)

/**
 * Saves a simulation that was finished before signing in, whichever dashboard page opens first.
 * The page is then loaded again, so it shows this simulation. After a failure the banner stays.
 */
export function DraftSaver({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [saving, setSaving] = useState(false)
  const [savedId, setSavedId] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    wizardStore.hydrate()
    if (!isFinishedNewDraft()) return
    let active = true
    setSaving(true)
    saveDraft()
      .then((id) => {
        if (active) setSavedId(id)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setSaving(false)
      })
    return () => {
      active = false
    }
  }, [user])

  return (
    <SavingContext.Provider value={saving}>
      <Fragment key={savedId}>{children}</Fragment>
    </SavingContext.Provider>
  )
}
