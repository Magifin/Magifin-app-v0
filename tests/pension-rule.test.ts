import { describe, expect, it } from "vitest"
import { SUPPORTED_TAX_YEARS } from "@/lib/fiscal/tax-year"
import { loadRuleBook } from "@/lib/fiscal/belgium/household/rule-book"
import {
  aboveFirstMax,
  generalPensionExample,
  PENSION_HIGH,
  PENSION_MAX,
  PENSION_MAX_BEFORE,
  PENSION_MIN,
  PENSION_RATE,
  pensionAt,
  startingPension,
  suggestedPension,
} from "@/lib/pension-rule"

describe("the general rule of pension savings", () => {
  it("follows the rules of the latest year", () => {
    const rule = loadRuleBook(Math.max(...SUPPORTED_TAX_YEARS))
    expect(PENSION_RATE).toBe(rule("pension_low_rate"))
    expect(PENSION_MAX).toBe(rule("pension_low_max"))
    expect(PENSION_HIGH).toEqual({ max: rule("pension_high_max"), rate: rule("pension_high_rate") })
    const { year, max } = PENSION_MAX_BEFORE
    expect(max).toBe(loadRuleBook(year + 1)("pension_low_max"))
  })

  it("lets everyone choose any amount up to the maximum", () => {
    const example = generalPensionExample(2026)
    expect(example).toMatchObject({ filingYear: 2027, people: 1 })
    expect(pensionAt(example, 1050)).toEqual({ perPerson: 1050, paid: 1050, gain: 315 })
    const { perPerson, paid, gain } = pensionAt(example, 228)
    expect([perPerson, paid]).toEqual([228, 228])
    expect(gain).toBeCloseTo(68.4, 6)
    expect(pensionAt(example, 5000)).toEqual({ perPerson: 1350, paid: 1350, gain: 337.5 })
    expect(pensionAt(example, 5).perPerson).toBe(PENSION_MIN)
  })

  it("says when paying more than the first maximum brings less", () => {
    const example = generalPensionExample(2026)
    expect(aboveFirstMax(example, 1050)).toBeNull()
    expect(aboveFirstMax(example, 1100)).toMatchObject({ extraPaid: 50, extraGain: -40 })
    expect(aboveFirstMax(example, 1260)!.extraGain).toBeCloseTo(0, 6)
    expect(aboveFirstMax(example, 1350)).toMatchObject({ extraPaid: 300, extraGain: 22.5 })
    // 364,50 and 340,20 are shown as 365 and 340, so the page says 25
    const points = [
      { perPerson: 1050, paid: 1050, gain: 340.2 },
      { perPerson: 1350, paid: 1350, gain: 364.5 },
    ]
    expect(aboveFirstMax({ ...example, options: points }, 1350)!.shownGain).toBe(25)
    // The best rate stays the suggestion
    expect(suggestedPension(example)).toBe(1050)
  })

  it("suggests the amount of last time, and the maximum of this year to someone who paid the maximum", () => {
    const example = generalPensionExample(2026)
    const suggested = (perPerson: number, isMax: boolean) =>
      suggestedPension({ ...example, before: { paidIn: 2024, perPerson, isMax } })
    expect(suggestedPension(example)).toBe(1050)
    expect(suggested(600, false)).toBe(600)
    expect(suggested(1020, true)).toBe(1050)
  })

  it("keeps the chosen amount on every page, but only for the year it was chosen for", () => {
    const example = generalPensionExample(2026)
    expect(startingPension(example, null)).toBe(1050)
    expect(startingPension(example, { year: 2026, amount: 228 })).toBe(228)
    expect(startingPension(example, { year: 2025, amount: 228 })).toBe(1050)
    expect(startingPension(example, { year: 2026, amount: 228 }, 600)).toBe(600)
    expect(startingPension(example, { year: 2026, amount: 5000 })).toBe(1350)
  })
})
