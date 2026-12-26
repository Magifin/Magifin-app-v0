"use client"

import { useCallback, useRef, useState } from "react"
import { NO_PROGRESS, type FilingProgress } from "@/lib/filing-progress"
import { requestJson } from "@/lib/request-json"

/** The progress of one declaration. Every change is saved at once, one after the other. */
export function useFilingProgress(simulationId: string, saved: FilingProgress | undefined) {
  const [progress, setProgress] = useState<FilingProgress>(saved ?? NO_PROGRESS)
  const [error, setError] = useState<string | null>(null)
  const latest = useRef(progress)
  const isSaving = useRef(false)

  const save = useCallback(async () => {
    if (isSaving.current) return
    isSaving.current = true
    try {
      let sent: FilingProgress
      do {
        sent = latest.current
        await requestJson(`/api/simulations/${simulationId}`, "PATCH", { filing: sent })
      } while (sent !== latest.current)
      setError(null)
    } catch (e) {
      setError(`Vos dernières coches ou réponses ne sont pas sauvegardées. ${(e as Error).message}`)
    } finally {
      isSaving.current = false
    }
  }, [simulationId])

  const change = useCallback(
    (changes: Partial<FilingProgress>) => {
      latest.current = { ...latest.current, ...changes }
      setProgress(latest.current)
      void save()
    },
    [save],
  )

  return { progress, change, error, retry: save }
}
