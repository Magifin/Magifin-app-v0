import { describe, expect, it } from "vitest"
import { computeHouseholdTax } from "@/lib/fiscal/belgium/household/compute"
import type { HouseholdInput, PersonInput } from "@/lib/fiscal/belgium/household/types"
import { otherIncomeGroups } from "@/lib/wizard/person-fields"

const result = (person: Partial<PersonInput>, filingYear: number, rest: Partial<HouseholdInput> = {}) =>
  computeHouseholdTax({ filingYear, municipalRate: 0, people: [{ salary: 0, ...person }], ...rest })

describe("extra reduction for unemployment benefits", () => {
  /** Tax before the reductions, and what is left of it */
  const taxes = (person: Partial<PersonInput>, year: number) => {
    const [p] = result(person, year).people
    const due = p.basicTax - p.taxFreeCredit
    return { due, left: due - p.reductions.replacementIncome }
  }
  // 60% of the tax that is left in declaration 2025, 40% in 2026, nothing from 2027
  it("takes a share of the tax that is left, up to the maximum benefit", () => {
    const { due, left } = taxes({ unemployment: 19_000 }, 2026)
    const before = left / 0.6
    expect(due).toBeGreaterThan(before)
    expect(result({ unemployment: 19_000 }, 2026).missing).toEqual([])
    // One euro of work income is enough to lose it
    const [mixed] = result({ unemployment: 19_000, salary: 1 }, 2026).people
    const mixedLeft = mixed.basicTax - mixed.taxFreeCredit - mixed.reductions.replacementIncome
    expect(Math.abs(mixedLeft - before)).toBeLessThan(2)
  })
  it("goes down above the maximum benefit", () => {
    const at = (unemployment: number) => {
      const [p] = result({ unemployment }, 2026).people
      const [q] = result({ unemployment, salary: 0.01 }, 2026).people
      const before = q.basicTax - q.taxFreeCredit - q.reductions.replacementIncome
      return { extra: p.reductions.replacementIncome - q.reductions.replacementIncome, before }
    }
    const { extra, before } = at(22_000)
    expect(extra).toBeCloseTo(Math.max(0, before - (22_000 - 21_526.79)) * 0.4, 1)
  })
  it("uses the other maximum with a second kind of benefit", () => {
    const both = { unemployment: 10_000, sickness: 10_000 }
    const [p] = result(both, 2025).people
    const [q] = result({ ...both, salary: 0.01 }, 2025).people
    const before = q.basicTax - q.taxFreeCredit - q.reductions.replacementIncome
    const extra = p.reductions.replacementIncome - q.reductions.replacementIncome
    expect(extra).toBeCloseTo(Math.max(0, before - 0.9 * (20_000 - 19_030)) * 0.6, 1)
  })
})

it("gives the higher unemployment reduction of 2027 to single parents of one or two children only", () => {
  const reduction = (count: number, otherAdult = false) =>
    result({ unemployment: 21_800 }, 2027, { children: { count }, otherAdult }).people[0].reductions
      .replacementIncome
  expect(reduction(0)).toBeCloseTo(545.51, 2)
  expect(reduction(1)).toBeGreaterThan(545.51)
  expect(reduction(1, true)).toBeCloseTo(545.51, 2)
  expect(reduction(3)).toBeLessThanOrEqual(545.51)
})

describe("tax on investment gains", () => {
  const gains = (person: Partial<PersonInput>, year = 2027) => {
    const without = result({ salary: 40_000 }, year)
    const withGains = result({ salary: 40_000, ...person }, year)
    return { cost: without.balance - withGains.balance, missing: withGains.missing }
  }
  it("exempts the first 10,000 euros of each person, then takes 10%", () => {
    expect(gains({ capitalGains: 9_000 }).cost).toBeCloseTo(0, 6)
    expect(gains({ capitalGains: 14_000 }).cost).toBeCloseTo(400, 6)
  })
  it("pays back what the bank withheld too much", () => {
    expect(gains({ capitalGains: 14_000, capitalGainsTaxWithheld: 1_400 }).cost).toBeCloseTo(-1_000, 6)
  })
  it("asks for the gain when only the withheld tax is known", () => {
    expect(gains({ capitalGainsTaxWithheld: 500 })).toEqual({ cost: 0, missing: ["capitalGains"] })
  })
  it("did not exist before income 2026", () => {
    expect(gains({ capitalGains: 50_000, capitalGainsTaxWithheld: 5_000 }, 2026)).toEqual({ cost: 0, missing: [] })
    const asked = (year: number) => otherIncomeGroups(year).flatMap((g) => g.fields.map((f) => f.id))
    expect(asked(2026)).not.toContain("capitalGains")
    expect(asked(2027)).toContain("capitalGains")
  })
})
