"use client"

import { useEffect, useMemo, useState } from "react"
import { useAuth } from "@/lib/auth-context"
import { mapWizardAnswers, type WizardMapping } from "@/lib/fiscal/belgium/household/from-wizard"
import type { TaxAnswer } from "@/lib/fiscal/belgium/report-types"
import { withDefaultAnswers, type WizardAnswers } from "@/lib/wizard-store"

async function calculateTax(answers: WizardAnswers, signal: AbortSignal): Promise<TaxAnswer> {
  const response = await fetch("/api/tax/household", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answers: withDefaultAnswers(answers) }),
    signal,
  })
  const data = await response.json().catch(() => null)
  if (!data?.ok) throw new Error(data?.error ?? "Le calcul n'a pas pu être effectué.")
  return { result: data.result, report: data.report }
}

interface TaxState {
  answers: WizardAnswers | null
  userId: string | null
  answer: TaxAnswer | null
  error: string | null
}

/**
 * The tax of these answers, always recalculated with the current rules, and what the account of this
 * person gives access to
 */
export function useTaxResult(answers: WizardAnswers | null) {
  const { user, isLoading: authLoading } = useAuth()
  const userId = user?.id ?? null
  const mapping = useMemo<WizardMapping | null>(
    () => (answers ? mapWizardAnswers(withDefaultAnswers(answers)) : null),
    [answers],
  )
  const isReady = mapping?.status === "ready"
  const [state, setState] = useState<TaxState>({ answers: null, userId: null, answer: null, error: null })

  useEffect(() => {
    if (!answers || !isReady || authLoading) return
    const controller = new AbortController()
    calculateTax(answers, controller.signal)
      .then((answer) => setState({ answers, userId, answer, error: null }))
      .catch((e: Error) => {
        if (!controller.signal.aborted) setState({ answers, userId, answer: null, error: e.message })
      })
    return () => controller.abort()
  }, [answers, isReady, authLoading, userId])

  // A result of other answers, or of another account, must never be shown, not even for a moment
  const isCurrent = isReady && state.answers === answers && state.userId === userId
  return {
    mapping,
    result: isCurrent ? (state.answer?.result ?? null) : null,
    report: isCurrent ? (state.answer?.report ?? null) : null,
    error: isCurrent ? state.error : null,
    loading: isReady && !isCurrent,
    /** The last answers of this person that were calculated, with their own result */
    latest: state.answers && state.answer && state.userId === userId ? { answers: state.answers, ...state.answer } : null,
  }
}
