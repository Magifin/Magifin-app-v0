"use client"

import { Fragment, createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { useAuth } from "@/lib/auth-context"
import { isFinishedNewDraft, saveDraft } from "@/lib/save-draft"
import { isHiddenTab, wizardStore } from "@/lib/wizard-store"

const SavingContext = createContext(false)

/** True while a finished draft is being saved */
export const useIsSavingDraft = () => useContext(SavingContext)

/**
 * Saves a simulation that was finished before signing in, whichever dashboard page opens first.
 * The page is then loaded again, so it shows this simulation. After a failure the banner stays.
 * Only the tab on screen saves: several open tabs would each make their own copy.
 */
export function DraftSaver({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [saving, setSaving] = useState(false)
  const [savedId, setSavedId] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let active = true
    const save = () => {
      if (isHiddenTab()) return
      document.removeEventListener("visibilitychange", save)
      wizardStore.hydrate()
      if (!isFinishedNewDraft()) return
      setSaving(true)
      saveDraft()
        .then((id) => {
          if (active) setSavedId(id)
        })
        .catch(() => {})
        .finally(() => {
          if (active) setSaving(false)
        })
    }
    document.addEventListener("visibilitychange", save)
    save()
    return () => {
      active = false
      document.removeEventListener("visibilitychange", save)
    }
  }, [user])

  return (
    <SavingContext.Provider value={saving}>
      <Fragment key={savedId}>{children}</Fragment>
    </SavingContext.Provider>
  )
}
