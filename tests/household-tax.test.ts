import { describe, expect, it } from "vitest"
import { computeHouseholdTax } from "@/lib/fiscal/belgium/household/compute"
import { createRuleBook, loadRuleBook } from "@/lib/fiscal/belgium/household/rule-book"
import type { HouseholdInput } from "@/lib/fiscal/belgium/household/types"

// Salaries are chosen so that 40,000 is left after work expenses. Expected values worked out by hand.
const single: HouseholdInput = { filingYear: 2026, people: [{ salary: 45_930 }], municipalRate: 0.08 }
const total = (input: HouseholdInput) => computeHouseholdTax(input).totalTax

describe("single person, filed in 2026", () => {
  it("without children", () => {
    // (14,112 - 2,727.50) x 1.08
    expect(total(single)).toBeCloseTo(12_295.26, 1)
  })
  it("single parent with 2 children", () => {
    // 10,910 + 5,110 + 1,980 = 18,000 -> 2,865 + 1,458 + 672 = 4,995
    expect(total({ ...single, children: { count: 2 } })).toBeCloseTo((14_112 - 4_995) * 1.08, 1)
  })
  it("shared custody gives half", () => {
    const { people } = computeHouseholdTax({ ...single, sharedChildren: { count: 2 } })
    expect(people[0].taxFreeAmount).toBe(10_910 + 2_555 + 1_980)
  })
  it("a disabled child counts as two", () => {
    const { people } = computeHouseholdTax({ ...single, children: { count: 1, severeDisability: 1 } })
    expect(people[0].taxFreeAmount).toBe(10_910 + 5_110 + 1_980)
  })
  it("municipal tax comes after the reductions", () => {
    const withPension = { ...single, people: [{ salary: 45_930, pensionSavings: 1_050 }] } as HouseholdInput
    expect(total(single) - total(withPension)).toBeCloseTo(315 * 1.08, 2)
  })
  it("limits childcare per day", () => {
    const input = { ...single, children: { count: 1 }, childcare: { cost: 1_000, days: 10 } }
    expect(computeHouseholdTax(input).people[0].reductions.childcare).toBeCloseTo(169 * 0.45, 2)
  })
  it("pays back part of the child advantage on a low income", () => {
    const { totalTax } = computeHouseholdTax({ ...single, people: [{ salary: 10_000 }], children: { count: 2 } })
    expect(totalTax).toBe(-1_100)
  })
})

describe("couple", () => {
  it("one income, filed in 2027: same result as the published Indexo example (2,002)", () => {
    const { totalTax, maritalShare } = computeHouseholdTax({
      filingYear: 2027,
      people: [{ salary: 28_977.1 + 6_070 }, { salary: 0 }],
      municipalRate: 0.07,
    })
    expect(maritalShare).toBeCloseTo(8_693.13, 1)
    expect(Math.round(totalTax)).toBe(2_002)
  })
  it("limits the marital quotient", () => {
    const people: HouseholdInput["people"] = [{ salary: 80_000 }, { salary: 0 }]
    const share = (filingYear: number) =>
      computeHouseholdTax({ filingYear, people, municipalRate: 0 }).maritalShare
    expect(share(2026)).toBe(13_460)
    expect(share(2027)).toBe(11_780)
  })
  it("gives no share when both earn enough", () => {
    const input: HouseholdInput = { filingYear: 2027, people: [{ salary: 40_000 }, { salary: 35_000 }], municipalRate: 0 }
    expect(computeHouseholdTax(input).maritalShare).toBe(0)
  })
  it("does not depend on the order of the partners", () => {
    const a = { salary: 52_000, pensionSavings: 1_050 }
    const b = { salary: 9_000 }
    const rest = { filingYear: 2027, children: { count: 3 }, municipalRate: 0.08 }
    expect(total({ ...rest, people: [a, b] })).toBeCloseTo(total({ ...rest, people: [b, a] }), 6)
  })
})

describe("Walloon housing", () => {
  it("housing cheque: 1,520 and 125 per child, halved after 10 years", () => {
    const cheque = (firstTenYears: boolean) =>
      computeHouseholdTax({
        filingYear: 2027,
        people: [{ salary: 30_000, housingCheque: { paid: 9_000, firstTenYears } }],
        children: { count: 2 },
        municipalRate: 0.08,
      }).refundableCredits.housingCheque
    expect(cheque(true)).toBe(1_770)
    expect(cheque(false)).toBe(885)
  })
})

describe("safety", () => {
  it("marks a result with unsupported income as incomplete", () => {
    const input: HouseholdInput = { ...single, people: [{ salary: 40_000, unsupportedIncome: { holidayPay: 500 } }] }
    expect(computeHouseholdTax(input)).toMatchObject({ complete: false, missing: ["holidayPay"] })
  })
  it("refuses a year without rules and a missing rule", () => {
    expect(() => total({ ...single, filingYear: 2030 })).toThrow()
    expect(() => createRuleBook([])("exempt_base")).toThrow("Missing fiscal rule")
  })
  it("has the same rules in every year", () => {
    expect(() => [2026, 2027].map((y) => loadRuleBook(y)("housing_bonus_base"))).not.toThrow()
  })
  it("never lets a higher salary lower the income left", () => {
    const left = (salary: number) =>
      salary - total({ ...single, filingYear: 2027, people: [{ salary }], children: { count: 2 } })
    for (let salary = 5_000; salary < 120_000; salary += 500) {
      expect(left(salary + 500), `at ${salary}`).toBeGreaterThan(left(salary))
    }
  })
})
