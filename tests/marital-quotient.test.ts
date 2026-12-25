import { describe, expect, it } from "vitest"
import { computeHouseholdTax } from "@/lib/fiscal/belgium/household/compute"
import type { PersonInput } from "@/lib/fiscal/belgium/household/types"

const couple = (first: PersonInput, second: PersonInput = { salary: 0 }) =>
  computeHouseholdTax({ filingYear: 2026, people: [first, second], municipalRate: 0.08 })

/** Commentary 87/22 to 87/24: the part received keeps the kinds of income of the other partner */
describe("marital quotient", () => {
  it("gives the partner without income a pension reduction on the part received", () => {
    const result = couple({ salary: 0, pension: 50_000, taxWithheld: 11_000 })
    const [giver, receiver] = result.people
    expect(result.maritalShare).toBeCloseTo(13_460, 2)
    expect(receiver.taxableIncome).toBeCloseTo(13_460, 2)
    // 25% of 13,460 minus 25% of 10,910: the reduction removes all of it
    expect(receiver.reductions.replacementIncome).toBeCloseTo(637.5, 2)
    expect(receiver.tax).toBeCloseTo(0, 2)
    expect(giver.reductions.replacementIncome).toBeCloseTo(1_820.35, 2)
    expect(result.balance).toBeCloseTo(2_352.27, 2)
    // Until the State's calculator confirms it
    expect(result.missing).toContain("replacementIncomeOfCouple")
  })

  it("splits a mixed income in proportion", () => {
    const { people } = couple({ salary: 30_000, pension: 30_000 })
    const [giver, receiver] = people
    // Net salary 24,070 and pension 30,000: the part received holds 55.5% of pension
    const pensionPart = 30_000 / (24_070 + 30_000)
    expect(receiver.reductions.replacementIncome).toBeCloseTo(637.5 * pensionPart, 2)
    expect(giver.reductions.replacementIncome).toBeGreaterThan(0)
  })

  it("exempts the foreign salary in the part received", () => {
    const result = couple({ salary: 0, foreignSalary: { other: 60_000 } })
    expect(result.maritalShare).toBeGreaterThan(0)
    expect(result.incomeTax).toBeCloseTo(0, 2)
    expect(result.missing).toEqual([])
  })
})
