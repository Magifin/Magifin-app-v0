import { describe, expect, it } from "vitest"
import { computeHouseholdTax } from "@/lib/fiscal/belgium/household/compute"
import type { HouseholdInput } from "@/lib/fiscal/belgium/household/types"

/** Results of the State's own calculator (Tax-Calc), with invented cases */
describe("same result as Tax-Calc", () => {
  it("single employee, filed in 2026 (version IPP_EX_2026 V_1.8.0)", () => {
    const result = computeHouseholdTax({
      filingYear: 2026,
      people: [{ salary: 45_000, taxWithheld: 12_000, socialContributionWithheld: 400 }],
      municipalRate: 0.08,
    })
    const [person] = result.people
    expect(person.taxableIncome).toBeCloseTo(39_070, 2)
    expect(person.basicTax).toBeCloseTo(13_693.5, 2)
    expect(person.taxFreeCredit).toBeCloseTo(2_727.5, 2)
    expect(result.incomeTax).toBeCloseTo(10_966, 2)
    expect(result.municipalTax).toBeCloseTo(877.28, 2)
    expect(result.socialContribution).toBeCloseTo(404.7, 1)
    // The State rounds each step, so a difference of a few cents is normal
    expect(Math.abs(result.balance - 152.01)).toBeLessThan(0.05)
  })

  it("single parent with two children over 3, filed in 2026 (version IPP_EX_2026 V_1.8.0)", () => {
    const result = computeHouseholdTax({
      filingYear: 2026,
      people: [{ salary: 38_000, taxWithheld: 8_000, socialContributionWithheld: 300 }],
      children: { count: 2 },
      municipalRate: 0.08,
    })
    const [person] = result.people
    expect(person.taxableIncome).toBeCloseTo(32_070, 2)
    expect(person.basicTax).toBeCloseTo(10_543.5, 2)
    expect(person.taxFreeCredit).toBeCloseTo(4_995, 2)
    expect(result.incomeTax).toBeCloseTo(5_548.5, 2)
    expect(result.municipalTax).toBeCloseTo(443.88, 2)
    expect(result.socialContribution).toBeCloseTo(266.94, 1)
    expect(Math.abs(result.balance - 2_040.68)).toBeLessThan(0.05)
  })

  it("married couple without children, filed in 2026 (version IPP_EX_2026 V_1.8.0)", () => {
    const result = computeHouseholdTax({
      filingYear: 2026,
      people: [
        { salary: 45_000, taxWithheld: 12_000, socialContributionWithheld: 400 },
        { salary: 30_000, taxWithheld: 5_000, socialContributionWithheld: 200 },
      ],
      municipalRate: 0.08,
    })
    const [older, younger] = result.people
    expect(older.taxableIncome).toBeCloseTo(39_070, 2)
    expect(younger.taxableIncome).toBeCloseTo(24_070, 2)
    expect(older.basicTax).toBeCloseTo(13_693.5, 2)
    expect(younger.basicTax).toBeCloseTo(7_180, 2)
    expect(result.incomeTax).toBeCloseTo(15_418.5, 2)
    expect(result.municipalTax).toBeCloseTo(1_233.48, 2)
    expect(result.socialContribution).toBeCloseTo(632.39, 2)
    expect(Math.abs(result.balance - 315.62)).toBeLessThan(0.05)
  })
})

describe("special social security contribution", () => {
  const contribution = (people: HouseholdInput["people"]) =>
    computeHouseholdTax({ filingYear: 2026, people, municipalRate: 0 }).socialContribution
  /** Salary that leaves this taxable income, above the maximum of the standard expenses */
  const salary = (taxable: number) => ({ salary: taxable + 5_930 })

  it("nothing on a low income, and a maximum on a high one", () => {
    expect(contribution([{ salary: 20_000 }])).toBe(0)
    expect(contribution([salary(60_181.95)])).toBeCloseTo(731.28, 2)
    expect(contribution([salary(200_000)])).toBe(731.28)
  })
  it("a couple has its own scale, on the income of both", () => {
    const couple = (taxable: number) => contribution([salary(taxable / 2), salary(taxable / 2)])
    expect(couple(50_000)).toBeCloseTo(123.95 + (50_000 - 21_070.96) * 0.013, 2)
    expect(couple(70_000)).toBe(632.39)
    expect(couple(80_000)).toBeCloseTo(632.39 + (80_000 - 74_688) * 0.013629, 2)
    expect(couple(100_000)).toBe(731.28)
  })

  it("pensioner taxed alone, filed in 2026", () => {
    const result = computeHouseholdTax({
      filingYear: 2026,
      people: [{ salary: 0, pension: 22_000, taxWithheld: 2_500 }],
      municipalRate: 0.08,
    })
    expect(Math.abs(result.balance - 1_348.26)).toBeLessThan(0.05)
  })

  it("single parent with childcare, pension savings, donations and vouchers, filed in 2026", () => {
    const result = computeHouseholdTax({
      filingYear: 2026,
      people: [
        {
          salary: 42_000,
          taxWithheld: 10_500,
          socialContributionWithheld: 350,
          pensionSavings: 990,
          serviceVouchers: 100,
        },
      ],
      children: { count: 1 },
      childcare: { cost: 1_200, days: 200 },
      donations: 200,
      municipalRate: 0.08,
    })
    expect(Math.abs(result.balance - 2_465.08)).toBeLessThan(0.05)
  })

  it("pensioner couple with one pension, filed in 2026", () => {
    const result = computeHouseholdTax({
      filingYear: 2026,
      people: [{ salary: 0, pension: 36_000, taxWithheld: 6_000 }, { salary: 0 }],
      municipalRate: 0.08,
    })
    expect(result.maritalShare).toBeCloseTo(10_800, 2)
    expect(Math.abs(result.balance - 3_322.84)).toBeLessThan(0.05)
  })
})
