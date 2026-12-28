import { expect, it } from "vitest"
import { SUPPORTED_TAX_YEARS } from "@/lib/fiscal/tax-year"
import { loadRuleBook } from "@/lib/fiscal/belgium/household/rule-book"
import { generalPensionExample, PENSION_AMOUNTS, PENSION_RATE } from "@/lib/pension-rule"

it("the general example of pension savings follows the rules of the latest year", () => {
  const rule = loadRuleBook(Math.max(...SUPPORTED_TAX_YEARS))
  expect(PENSION_RATE).toBe(rule("pension_low_rate"))
  expect(PENSION_AMOUNTS.at(-1)).toBe(rule("pension_low_max"))
  expect(generalPensionExample(2026)).toMatchObject({ filingYear: 2027, people: 1 })
  expect(generalPensionExample(2026).options.at(-1)).toEqual({ perPerson: 1050, paid: 1050, gain: 315 })
})
