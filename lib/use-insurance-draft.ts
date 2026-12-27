"use client"

import { useMemo, useSyncExternalStore } from "react"
import { useAuth } from "@/lib/auth-context"
import { parseDraft, readStoredDraft, subscribeToDraft, type InsuranceDraft } from "@/lib/insurance-draft"

/** The request for an offer that the signed-in person started and did not send */
export function useInsuranceDraft(): InsuranceDraft | null {
  const { user } = useAuth()
  const stored = useSyncExternalStore(subscribeToDraft, readStoredDraft, () => null)
  return useMemo(() => parseDraft(stored, user?.id), [stored, user?.id])
}
