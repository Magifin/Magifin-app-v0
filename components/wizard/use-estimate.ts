import { useEffect, useState } from "react"
import { useTaxResult } from "@/lib/use-tax-result"
import type { WizardAnswers } from "@/lib/wizard-store"

/** While someone types, the calculation waits for a short pause */
const PAUSE = 400

/** The result so far. The last amount stays while the next one is calculated. */
export function useEstimate(answers: WizardAnswers, isAsked: boolean) {
  const [settled, setSettled] = useState(answers)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(answers), PAUSE)
    return () => clearTimeout(timer)
  }, [answers])
  const { mapping, result, report, error, latest } = useTaxResult(isAsked ? settled : null)
  const isReady = mapping?.status === "ready"
  return {
    mapping,
    answer: !isReady || error ? null : result && report ? { result, report } : latest,
    isCurrent: result !== null && settled === answers,
    error,
  }
}

export type Estimate = ReturnType<typeof useEstimate>
