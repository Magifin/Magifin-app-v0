"use client"

import { useEffect, useMemo, useState } from "react"
import { useTaxResult } from "@/lib/use-tax-result"
import { useWizard, wizardStore, type WizardAnswers } from "@/lib/wizard-store"
import { useFiscalRules, type FiscalRuleValues } from "@/lib/wizard/use-fiscal-rules"
import {
  applyExpenses,
  applyStandard,
  compareExpenses,
  contextOf,
  countExpenses,
  describeStandard,
  detailsOf,
  type ExpenseFieldId,
  type ExpenseOwner,
} from "@/lib/wizard/work-expenses"

/** While someone types, the calculation waits for a short pause */
const PAUSE = 400

const toRuleBook = (rules: FiscalRuleValues) => (id: string) => {
  if (rules[id] === undefined) throw new Error(`Missing fiscal rule: ${id}`)
  return rules[id]
}

/** The work expenses of one person: what was filled in, and how it compares with the standard amount */
export function useExpenses(owner: ExpenseOwner, field: ExpenseFieldId) {
  const { answers } = useWizard().state
  const rules = useFiscalRules(answers.taxYear)
  const details = detailsOf(answers, owner, field)
  const context = contextOf(answers, field)
  const total = countExpenses(details, context)
  const compare = (expenses: number) =>
    rules && compareExpenses(answers, owner, field, expenses, toRuleBook(rules))
  const standardRule = rules && describeStandard(field, toRuleBook(rules))
  return { answers, details, context, total, compare, standardRule, used: answers[owner][field] }
}

export const changeAnswers = (change: (answers: WizardAnswers) => WizardAnswers) => wizardStore.changeAnswers(change)

/**
 * How much less tax with the real expenses than with the standard amount. Undefined while it is
 * calculated, null when the other answers do not give a result yet.
 */
export function useTaxSaved(
  answers: WizardAnswers,
  owner: ExpenseOwner,
  field: ExpenseFieldId,
  /** The total of the calculation, or the amount that is in the answers now */
  source: "calculation" | "answer",
  isAsked: boolean,
): number | null | undefined {
  const [settled, setSettled] = useState(answers)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(answers), PAUSE)
    return () => clearTimeout(timer)
  }, [answers])
  const [real, standard] = useMemo(
    () => [
      source === "calculation" ? applyExpenses(settled, owner, field) : settled,
      applyStandard(settled, owner, field),
    ],
    [settled, owner, field, source],
  )
  const withReal = useTaxResult(isAsked ? real : null)
  const withStandard = useTaxResult(isAsked ? standard : null)
  if (withReal.mapping?.status !== "ready" || withStandard.mapping?.status !== "ready") return null
  if (withReal.error || withStandard.error) return null
  if (settled !== answers || !withReal.result || !withStandard.result) return undefined
  return Math.max(0, withReal.result.refundOrBalance - withStandard.result.refundOrBalance)
}
