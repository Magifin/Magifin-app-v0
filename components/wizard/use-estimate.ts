import { useEffect, useState } from "react"
import { useTaxResult } from "@/lib/use-tax-result"
import type { WizardAnswers } from "@/lib/wizard-store"
import { markChecked } from "@/lib/wizard/year-change"

/** While someone types, the calculation waits for a short pause */
const PAUSE = 400

/**
 * The result so far. The last amount stays while the next one is calculated. `openSteps`: the questions on screen,
 * joined with commas.
 */
export function useEstimate(answers: WizardAnswers, isAsked: boolean, openSteps: string) {
  const [settled, setSettled] = useState({ answers, checked: answers })
  useEffect(() => {
    const timer = setTimeout(() => setSettled({ answers, checked: markChecked(answers, openSteps.split(",")) }), PAUSE)
    return () => clearTimeout(timer)
  }, [answers, openSteps])
  const { mapping, result, report, error, latest } = useTaxResult(isAsked ? settled.checked : null)
  const isReady = mapping?.status === "ready"
  return {
    mapping,
    answer: !isReady || error ? null : result && report ? { result, report } : latest,
    isCurrent: result !== null && settled.answers === answers,
    error,
  }
}

export type Estimate = ReturnType<typeof useEstimate>
