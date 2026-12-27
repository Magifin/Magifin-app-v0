import { expect, it } from "vitest"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { buildTaxResult } from "@/lib/fiscal/belgium/household/result"
import { loadRuleBook } from "@/lib/fiscal/belgium/household/rule-book"
import { EXAMPLE, EXAMPLE_ANSWERS, EXAMPLE_CHILDCARE, EXAMPLE_DONATIONS } from "@/lib/landing/example"
import { withDefaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"

/** The municipal rate of Herve */
const RATE = 0.08

function refund(...changes: Partial<WizardAnswers>[]): number {
  const mapping = mapWizardAnswers(withDefaultAnswers(Object.assign({}, EXAMPLE_ANSWERS, ...changes)))
  if (mapping.status !== "ready") throw new Error(mapping.message)
  const { input } = mapping.request
  return buildTaxResult({ ...input, municipalRate: RATE }, loadRuleBook(input.filingYear)).refundOrBalance
}

const cents = (amount: number) => Number(amount.toFixed(2))

it("the example of the home page is what the tax engine calculates", () => {
  const before = refund()
  const after = refund(EXAMPLE_CHILDCARE, EXAMPLE_DONATIONS)
  const childcare = refund(EXAMPLE_CHILDCARE) - before
  expect({
    taxYear: EXAMPLE_ANSWERS.taxYear,
    before: cents(before),
    childcare: cents(childcare),
    donations: cents(after - before - childcare),
    after: cents(after),
  }).toEqual(EXAMPLE)
})
