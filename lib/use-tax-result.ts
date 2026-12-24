"use client"

import { useEffect, useMemo, useState } from "react"
import { mapWizardAnswers, type WizardMapping } from "@/lib/fiscal/belgium/household/from-wizard"
import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { withDefaultAnswers, type WizardAnswers } from "@/lib/wizard-store"

/** Asks the server for the tax of these answers. Null when an answer is missing. */
export async function calculateTax(
  answers: WizardAnswers,
  signal?: AbortSignal,
): Promise<TaxResult | null> {
  const mapping = mapWizardAnswers(withDefaultAnswers(answers))
  if (mapping.status !== "ready") return null
  const response = await fetch("/api/tax/household", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(mapping.request),
    signal,
  })
  const data = await response.json().catch(() => null)
  if (!data?.ok) throw new Error(data?.error ?? "Le calcul n'a pas pu être effectué.")
  return data.result
}

interface TaxState {
  answers: WizardAnswers | null
  result: TaxResult | null
  error: string | null
}

/** The tax of these answers, always recalculated with the current rules */
export function useTaxResult(answers: WizardAnswers | null) {
  const mapping = useMemo<WizardMapping | null>(
    () => (answers ? mapWizardAnswers(withDefaultAnswers(answers)) : null),
    [answers],
  )
  const [state, setState] = useState<TaxState>({ answers: null, result: null, error: null })

  useEffect(() => {
    if (!answers || mapping?.status !== "ready") return
    const controller = new AbortController()
    calculateTax(answers, controller.signal)
      .then((result) => setState({ answers, result, error: null }))
      .catch((e: Error) => {
        if (!controller.signal.aborted) setState({ answers, result: null, error: e.message })
      })
    return () => controller.abort()
  }, [answers, mapping])

  // A result of other answers must never be shown, not even for a moment
  const current = mapping?.status === "ready" && state.answers === answers
  return {
    mapping,
    result: current ? state.result : null,
    error: current ? state.error : null,
    loading: mapping?.status === "ready" && !current,
  }
}
