import { describe, expect, it } from "vitest"
import { computeHouseholdTax } from "@/lib/fiscal/belgium/household/compute"
import { createRuleBook, loadRuleBook } from "@/lib/fiscal/belgium/household/rule-book"
import { municipalities } from "@/lib/fiscal/belgium/data/municipalities-wallonia.json"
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
    const cheque = (firstTenYears: boolean) => {
      const result = computeHouseholdTax({
        filingYear: 2027,
        people: [{ salary: 30_000, housingCheque: { paid: 9_000, firstTenYears } }],
        children: { count: 2 },
        municipalRate: 0.08,
      })
      return result.people[0].reductions.housingCheque + result.refundableCredits.housingCheque
    }
    expect(cheque(true)).toBeCloseTo(1_770, 6)
    expect(cheque(false)).toBeCloseTo(885, 6)
  })
  it("housing cheque: lowers the municipal tax, and only the part above the tax is paid out", () => {
    const compute = (salary: number, paid: number) =>
      computeHouseholdTax({
        filingYear: 2026,
        people: [{ salary, housingCheque: { paid, firstTenYears: true } }],
        municipalRate: 0.08,
      })
    const gain = (salary: number, paid: number) => compute(salary, paid).balance - compute(salary, 0).balance
    // Enough tax: 1,000 less tax, and 8% of it less municipal tax
    expect(gain(40_000, 1_000)).toBeCloseTo(1_080, 6)
    expect(compute(40_000, 1_000).refundableCredits.housingCheque).toBe(0)
    // No tax at all: everything is paid out, without municipal tax
    expect(gain(10_000, 1_000)).toBeCloseTo(1_000, 6)
  })
})

describe("filed in 2025, income of 2024", () => {
  it("uses the amounts of that year", () => {
    const result = computeHouseholdTax({ filingYear: 2025, people: [{ salary: 45_000 }], municipalRate: 0.08 })
    const [person] = result.people
    // 45,000 - 5,750, then 3,955 + 4,840 + 5,098.50, and 25% of 10,570
    expect(person.taxableIncome).toBe(39_250)
    expect(person.basicTax).toBeCloseTo(13_893.5, 2)
    expect(person.taxFreeCredit).toBeCloseTo(2_642.5, 2)
    expect(result.totalTax).toBeCloseTo(11_251 * 1.08, 2)
  })
  it("still gives 45% on donations", () => {
    const withGift = (filingYear: number) =>
      computeHouseholdTax({ filingYear, people: [{ salary: 45_000 }], donations: 100, municipalRate: 0 }).incomeTax -
      computeHouseholdTax({ filingYear, people: [{ salary: 45_000 }], municipalRate: 0 }).incomeTax
    expect(withGift(2025)).toBeCloseTo(-45, 2)
    expect(withGift(2026)).toBeCloseTo(-30, 2)
  })
})

describe("pensions and replacement income", () => {
  const taxOf = (person: Partial<HouseholdInput["people"][0]>, filingYear = 2027, rest = {}) =>
    computeHouseholdTax({ filingYear, people: [{ salary: 0, ...person }], municipalRate: 0.07, ...rest })

  // Published on indexo.be for a single pensioner, income of 2026, municipal tax of 7%
  it.each([
    [18_000, 0],
    [20_110, 0],
    [22_000, 909.47],
    [25_000, 2_353.06],
    [30_000, 4_785.06],
    [40_000, 10_127.85],
    [60_000, 21_237.52],
  ])("pension of %i: same tax as the published example", (pension, expected) => {
    expect(Math.abs(taxOf({ pension }).totalTax - expected)).toBeLessThan(2)
  })
  it("a pensioner with 19,630 pays nothing in 2026", () => {
    expect(taxOf({ pension: 19_630 }, 2026).totalTax).toBeCloseTo(0, 2)
  })
  it("reduces the advantage when there is also a salary", () => {
    // 20,000 net salary and 20,000 sickness benefit, taxable 40,000
    const { people } = taxOf({ salary: 25_930, sickness: 20_000 }, 2026)
    const limit = 1 / 3 + ((2 / 3) * (57_560 - 40_000)) / 28_780
    expect(people[0].reductions.replacementIncome).toBeCloseTo((2_977.93 * limit) / 2, 2)
  })
  it("cuts the unemployment reduction from 2027, except for single parents", () => {
    const reduction = (filingYear: number, rest = {}) =>
      taxOf({ unemployment: 18_000 }, filingYear, rest).people[0].reductions.replacementIncome
    expect(reduction(2027)).toBeCloseTo(545.51, 2)
    expect(reduction(2026)).toBeGreaterThan(2_000)
    const singleParent = { children: { count: 1 } }
    expect(taxOf({ unemployment: 21_000 }, 2027, singleParent).people[0].reductions.replacementIncome)
      .toBeGreaterThan(545.51)
  })
})

describe("income with its own tax rate", () => {
  const alone = (person: Partial<HouseholdInput["people"][0]>) =>
    computeHouseholdTax({ filingYear: 2026, people: [{ salary: 45_930, ...person }], municipalRate: 0 })

  it("taxes holiday pay at the average rate", () => {
    const result = alone({ holidayPay: 2_000 })
    const [person] = result.people
    const kept = 1 - 5_930 / 47_930
    const rate = (person.basicTax - person.taxFreeCredit) / person.taxableIncome
    expect(person.separateTax).toBeCloseTo(2_000 * kept * rate, 2)
    expect(result.complete).toBe(true)
  })
  it("needs the rate of the last normal year for severance pay", () => {
    expect(alone({ severancePay: 10_000 }).missing).toEqual(["previousAverageRate"])
    const result = alone({ severancePay: 10_000, previousAverageRate: 0.25 })
    expect(result.people[0].separateTax).toBeCloseTo(10_000 * (1 - 5_930 / 55_930) * 0.25, 2)
    expect(result.complete).toBe(true)
  })
  it("exempts commuting: public transport fully, other transport up to 490", () => {
    const base = alone({}).totalTax
    expect(alone({ commuting: { publicTransport: 900 } }).totalTax).toBe(base)
    expect(alone({ commuting: { other: 900 } }).people[0].taxableIncome).toBeCloseTo(40_410, 2)
  })
  it("taxes rent from a business after standard costs", () => {
    // Costs: 40% of 12,000 = 4,800, limited to 2/3 x 1,000 x 5.63 = 3,753.33
    const { people } = alone({ businessRent: { cadastralIncome: 1_000, rent: 12_000 } })
    expect(people[0].taxableIncome).toBeCloseTo(40_000 + 12_000 - 3_753.33, 1)
  })
  it("adds the special social security contribution to the balance", () => {
    const { socialContribution, balance, totalTax } = alone({})
    expect(socialContribution).toBeCloseTo(335.5 + (40_000 - 37_344) * 0.04009, 2)
    expect(balance).toBeCloseTo(-totalTax - socialContribution, 6)
  })
})

describe("municipal rates", () => {
  it("has one rate per Walloon municipality", () => {
    expect(municipalities).toHaveLength(262)
    expect(new Set(municipalities.map((m) => m.ins)).size).toBe(262)
    expect(municipalities.find((m) => m.name === "Namur")?.rate).toBe(0.085)
    expect(municipalities.every((m) => m.rate >= 0.05 && m.rate <= 0.09)).toBe(true)
  })
})

describe("safety", () => {
  it("marks a result with unsupported income as incomplete", () => {
    const input: HouseholdInput = { ...single, people: [{ salary: 40_000, unsupportedIncome: { foreignIncome: 500 } }] }
    expect(computeHouseholdTax(input)).toMatchObject({ complete: false, missing: ["foreignIncome"] })
  })
  it("refuses a year without rules and a missing rule", () => {
    expect(() => total({ ...single, filingYear: 2030 })).toThrow()
    expect(() => createRuleBook([])("exempt_base")).toThrow("Missing fiscal rule")
  })
  it("has the same rules in every year", () => {
    expect(() => [2025, 2026, 2027].map((y) => loadRuleBook(y)("housing_bonus_base"))).not.toThrow()
  })
  it("never lets a higher salary lower the income left", () => {
    const left = (salary: number) =>
      salary - total({ ...single, filingYear: 2027, people: [{ salary }], children: { count: 2 } })
    for (let salary = 5_000; salary < 120_000; salary += 500) {
      expect(left(salary + 500), `at ${salary}`).toBeGreaterThan(left(salary))
    }
  })
})

describe("sport, flexi-job, foreign and investment income", () => {
  const with_ = (extra: Partial<HouseholdInput["people"][0]>) =>
    computeHouseholdTax({ ...single, people: [{ salary: 45_930, ...extra }] })

  it("taxes a flexi-job only above the maximum", () => {
    expect(with_({ flexiJob: 18_000 }).totalTax).toBeCloseTo(total(single), 2)
    // 1,000 more salary at 45%, plus 8% municipal tax. The standard expenses are already at the maximum.
    expect(with_({ flexiJob: 19_000 }).totalTax - total(single)).toBeCloseTo(1_000 * 0.45 * 1.08, 2)
  })
  it("taxes sport income at 33% next to a higher salary", () => {
    const { people } = with_({ sportPay: 5_000 })
    const net = 50_930 - 5_930
    expect(people[0].separateTax).toBeCloseTo((net * 5_000 * 0.33) / 50_930, 2)
  })
  it("taxes sport income normally when it is the main income", () => {
    const { people } = computeHouseholdTax({ ...single, people: [{ salary: 1_000, sportPay: 40_000 }] })
    expect(people[0].separateTax).toBe(0)
    expect(people[0].taxableIncome).toBeCloseTo(41_000 - 5_930, 2)
  })
  it("a salary taxed abroad gives no Belgian tax when it is the only income", () => {
    const abroad = (foreignSalary: { neighbour?: number; other?: number }) =>
      computeHouseholdTax({ ...single, people: [{ salary: 0, foreignSalary }] })
    expect(abroad({ other: 45_930 }).totalTax).toBeCloseTo(0, 2)
    // Luxembourg: no income tax, but 8% municipal tax on the tax that would be due
    expect(abroad({ neighbour: 45_930 }).totalTax).toBeCloseTo(11_384.5 * 0.08, 1)
  })
  it("a salary taxed abroad raises the rate on the Belgian salary", () => {
    const half = computeHouseholdTax({
      ...single,
      people: [{ salary: 22_965, foreignSalary: { other: 22_965 } }],
    })
    expect(half.totalTax).toBeCloseTo(total(single) / 2, 1)
  })
  it("gives back the tax on dividends up to the maximum", () => {
    expect(total(single) - with_({ dividendTaxWithheld: 100 }).totalTax).toBeCloseTo(100, 2)
    expect(total(single) - with_({ dividendTaxWithheld: 900 }).totalTax).toBeCloseTo(249.9, 2)
  })
  it("taxes dividends of a foreign broker only above the exempt part, which counts once", () => {
    const extra = (change: Parameters<typeof with_>[0]) => with_(change).totalTax - total(single)
    expect(extra({ foreignDividends: 833 })).toBeCloseTo(0, 2)
    // Example of Test Achats: 1 000 gross from the United States, 850 received
    expect(extra({ foreignDividends: 850 })).toBeCloseTo(5.1, 2)
    // 500 of dividends in Belgium leave 333 for the broker abroad
    expect(extra({ dividendTaxWithheld: 150, foreignDividends: 1_000 })).toBeCloseTo(-150 + 667 * 0.3, 2)
    expect(extra({ dividendTaxWithheld: 900, foreignDividends: 100 })).toBeCloseTo(-249.9 + 30, 2)
  })
  it("taxes investment income without municipal tax", () => {
    const { totalTax } = with_({ investmentStandard: 1_000, investmentReduced: 100 })
    expect(totalTax - total(single)).toBeCloseTo(315, 2)
  })
})
