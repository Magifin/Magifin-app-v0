import { describe, expect, it } from "vitest"
import { computeHouseholdTax } from "@/lib/fiscal/belgium/household/compute"
import { loadRuleBook } from "@/lib/fiscal/belgium/household/rule-book"
import { activityIncome, advanceBonus, advanceSurcharge } from "@/lib/fiscal/belgium/household/self-employed"
import type { PersonInput } from "@/lib/fiscal/belgium/household/types"

const net = (person: Partial<PersonInput>, year = 2026) =>
  activityIncome({ salary: 0, ...person }, loadRuleBook(year))
const compute = (people: Partial<PersonInput>[], filingYear = 2026) =>
  computeHouseholdTax({
    filingYear,
    people: people.map((p) => ({ salary: 0, ...p })) as [PersonInput],
    municipalRate: 0.08,
  })

describe("standard and actual expenses (art. 51)", () => {
  it("takes 30% for a trade, after social contributions and up to a maximum", () => {
    expect(net({ businessProfit: 12_000, businessContributions: 2_000 }).business).toBeCloseTo(7_000)
    expect(net({ businessProfit: 40_000, businessContributions: 8_000 }).business).toBeCloseTo(26_070)
  })
  it("takes steps for a liberal profession", () => {
    // Published example for income 2026: 30,000 receipts and 5,000 contributions give 3,460.64
    const { profession } = net({ professionIncome: 30_000, professionContributions: 5_000 }, 2027)
    expect(25_000 - profession).toBeCloseTo(3_460.64)
  })
  it("takes 3% for a director and 5% for a helping partner", () => {
    expect(net({ directorPay: 50_000, directorContributions: 10_000 }).director).toBeCloseTo(38_800)
    expect(net({ helperPay: 20_000 }).helper).toBeCloseTo(19_000)
  })
  it("counts gains taxed normally for the standard expenses, except after the activity ended", () => {
    expect(net({ businessProfit: 8_000, normalGains: 1_000 }).business).toBeCloseTo(6_300)
    expect(net({ professionIncome: 5_000, normalGains: 1_000 }).profession).toBeCloseTo(4_278)
    expect(net({ normalGains: 1_000 }).business).toBe(1_000)
  })
  it("uses the actual expenses when they are higher, also when they give a loss", () => {
    expect(net({ businessProfit: 20_000, businessExpenses: 25_000 }).business).toBeCloseTo(-5_000)
  })
})

/** Examples of the administrative commentary 157/59 to 157/61 and 157/75 to 157/79, declaration 2015 */
describe("payments in advance", () => {
  const rates: Record<string, number> = {
    advance_tax_factor: 1.06,
    advance_surcharge_rate: 0.0169,
    advance_credit_rate_1: 0.0225,
    advance_credit_rate_2: 0.0188,
    advance_credit_rate_3: 0.015,
    advance_credit_rate_4: 0.0113,
    advance_surcharge_share: 0.9,
    advance_surcharge_min: 40,
    advance_surcharge_min_share: 0.01,
    advance_bonus_rate_1: 0.0113,
    advance_bonus_rate_2: 0.0094,
    advance_bonus_rate_3: 0.0075,
    advance_bonus_rate_4: 0.0056,
  }
  const rule = (id: string) => rates[id]

  it("charges a surcharge without payments", () => {
    expect(advanceSurcharge(9_032.5, 0, [0, 0, 0, 0], rule).surcharge).toBeCloseTo(145.63, 2)
  })
  it("charges nothing below the minimum", () => {
    expect(advanceSurcharge(9_032.5, 0, [700, 800, 1_500, 1_000], rule).surcharge).toBe(0)
    expect(advanceSurcharge(728.5, 0, [100, 0, 0, 0], rule).surcharge).toBe(0)
  })
  it("gives a bonus on payments up to the tax that is left", () => {
    const none = [0, 0, 0, 0]
    expect(advanceBonus(8_584.21, 6_000, [4_000, 0, 0, 0], none, rule)).toBeCloseTo(35.02, 2)
    expect(advanceBonus(8_584.21, 6_000, [1_500, 1_000, 0, 0], none, rule)).toBeCloseTo(26.35, 2)
  })
  it("gives the bonus only on what the surcharge did not need", () => {
    const payments = [1_750, 1_750, 1_750, 1_750]
    const { surcharge, used } = advanceSurcharge(5_000, 100, payments, rule)
    expect(surcharge).toBe(0)
    expect(used[2]).toBeCloseTo(1_040, 0)
    expect(advanceBonus(8_200, 2_100, payments, used, rule)).toBeCloseTo(12.85, 1)
    expect(advanceBonus(8_200, 4_600, payments, used, rule)).toBe(0)
  })
})

describe("self-employed households", () => {
  it("calculates a trader without payments in advance", () => {
    const result = compute([{ businessProfit: 30_000 }])
    // Same net income and tax as the partner in the third Tax-Calc case
    expect(result.incomeTax).toBeCloseTo(4_452.5, 2)
    // The low-activity credit counts before the rate
    expect(result.advanceSurcharge).toBeCloseTo((4_452.5 * 1.06 - 583.54) * 0.0675 * 0.9, 2)
    expect(result.refundableCredits.lowActivity).toBeCloseTo(583.54, 2)
    expect(result.socialContribution).toBe(0)
    expect(result.balance).toBeCloseTo(-4_476.43, 2)
  })
  it("uses the actual expenses when they are higher than the standard amount", () => {
    const taxable = (person: Partial<PersonInput>) => compute([person]).people[0].taxableIncome
    expect(taxable({ businessProfit: 70_000, businessContributions: 13_000, businessExpenses: 22_000 })).toBe(35_000)
    expect(taxable({ professionIncome: 80_000, professionContributions: 16_000, professionExpenses: 25_000 })).toBe(39_000)
    expect(taxable({ directorPay: 60_000, directorContributions: 12_000, directorExpenses: 5_000 })).toBe(43_000)
    expect(taxable({ businessProfit: 40_000, businessExpenses: 1_000 })).toBe(34_070)
  })
  it("charges no surcharge on a trade from declaration 2027, only on a director", () => {
    expect(compute([{ businessProfit: 60_000 }], 2027).advanceSurcharge).toBe(0)
    expect(compute([{ directorPay: 60_000 }], 2027).advanceSurcharge).toBeGreaterThan(0)
  })
  it("charges no surcharge to a starter", () => {
    expect(compute([{ businessProfit: 60_000, starter: true }]).advanceSurcharge).toBe(0)
  })
  it("sets a loss against the salary, then against the income of the partner", () => {
    const loss = { businessProfit: 0, businessExpenses: 10_000 }
    expect(compute([{ salary: 45_000, ...loss }]).people[0].taxableIncome).toBeCloseTo(29_070)
    const couple = compute([loss, { salary: 60_000 }])
    expect(couple.people[0].taxableIncome + couple.people[1].taxableIncome).toBeCloseTo(44_070)
    expect(compute([{ salary: 45_000, previousLosses: 5_000 }]).people[0].taxableIncome).toBeCloseTo(34_070)
  })
  it("keeps separate maximums for a salary and a trade", () => {
    expect(compute([{ salary: 45_000, businessProfit: 30_000 }]).people[0].taxableIncome).toBeCloseTo(63_140)
  })
  it("moves the pay of the helping partner", () => {
    const { people } = compute([
      { businessProfit: 60_000, businessExpenses: 10_000, helperPaid: 15_000 },
      { helperPay: 15_000 },
    ])
    expect(people[0].taxableIncome + people[1].taxableIncome).toBeCloseTo(35_000 + 14_250)
  })
  it("gives the surcharge of the marital quotient to the partner who works", () => {
    const paid = compute([{ directorPay: 60_000, advancePayment1: 20_000 }, {}])
    expect(paid.maritalShare).toBeGreaterThan(0)
    expect(paid.advanceSurcharge).toBe(0)
  })
  it("never raises the tax because of a gain with its own rate", () => {
    const low = compute([{ businessProfit: 8_000, gains33: 1_000 }])
    expect(low.incomeTax).toBe(0)
    const high = compute([{ businessProfit: 90_000, gains16: 10_000 }])
    expect(high.people[0].separateTax).toBeCloseTo(1_650)
  })
  it("gives the low-activity credit to a permanent public servant, not to an employee", () => {
    const pay = { salary: 20_000 }
    expect(compute([pay]).refundableCredits.lowActivity).toBe(0)
    expect(compute([{ ...pay, publicServant: true }]).refundableCredits.lowActivity).toBeCloseTo(970)
    expect(compute([{ businessProfit: 15_000, secondaryActivity: true }]).refundableCredits.lowActivity).toBe(0)
    const couple = (secondaryActivity: boolean) =>
      compute([{ salary: 40_000 }, { helperPay: 12_000, secondaryActivity }]).refundableCredits.lowActivity
    expect(couple(false)).toBeGreaterThan(0)
    expect(couple(true)).toBe(0)
  })
})
