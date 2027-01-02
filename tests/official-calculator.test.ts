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

/** Entered by Gaetan in Tax-Calc on 25 December 2026, income 2025, municipal tax 8% */
describe("same result as Tax-Calc for the self-employed", () => {
  const compute = (people: HouseholdInput["people"]) =>
    computeHouseholdTax({ filingYear: 2026, people, municipalRate: 0.08 })
  const toPay = (result: ReturnType<typeof compute>, official: number) =>
    expect(Math.abs(-result.balance - official)).toBeLessThan(0.05)

  it("shop owner: the low-activity credit lowers the surcharge", () => {
    const result = compute([{ salary: 0, businessProfit: 40_000, businessContributions: 8_000 }])
    expect(result.people[0].taxableIncome).toBeCloseTo(26_070, 2)
    expect(result.refundableCredits.lowActivity).toBeCloseTo(315.24, 2)
    expect(result.advanceSurcharge).toBeCloseTo(319.09, 1)
    toPay(result, 5_676.55)
  })
  it("employee with a side activity", () => {
    const result = compute([
      {
        salary: 45_000,
        taxWithheld: 12_000,
        socialContributionWithheld: 400,
        professionIncome: 10_000,
        professionContributions: 1_000,
        secondaryActivity: true,
      },
    ])
    expect(result.people[0].taxableIncome).toBeCloseTo(45_760.02, 2)
    expect(result.socialContribution).toBeCloseTo(543.86, 1)
    toPay(result, 3_238.49)
  })
  it("director with their own social status: no special social security contribution", () => {
    const result = compute([
      { salary: 0, directorPay: 60_000, directorContributions: 12_000, directorTaxWithheld: 14_000 },
    ])
    expect(result.advanceSurcharge).toBe(0)
    expect(result.socialContribution).toBe(0)
    // Tax-Calc said 2,037.68 with the contribution (554.25) switched on, so 1,483.43 without it
    toPay(result, 1_483.43)
  })
  it("director under the social security of employees: the contribution is added", () => {
    const pay = { salary: 0, directorPay: 60_000, directorContributions: 12_000, directorEmployee: true }
    const standard = compute([{ ...pay, directorTaxWithheld: 14_000 }])
    expect(standard.socialContribution).toBeCloseTo(554.25, 1)
    toPay(standard, 2_037.68)
    const expenses = compute([{ ...pay, directorTaxWithheld: 10_000, directorExpenses: 5_000 }])
    expect(expenses.socialContribution).toBeCloseTo(507.99, 1)
    toPay(expenses, 4_473.8)
    toPay(
      compute([{ ...pay, directorTaxWithheld: 10_000, directorExpenses: 5_000, directorContributionWithheld: 300 }]),
      4_173.8,
    )
  })
  it("shop owner with actual expenses", () => {
    toPay(
      compute([{ salary: 0, businessProfit: 70_000, businessContributions: 13_000, businessExpenses: 22_000 }]),
      10_453.48,
    )
  })
  it("consultant with actual expenses and payments in advance", () => {
    const result = compute([
      {
        salary: 0,
        professionIncome: 80_000,
        professionContributions: 16_000,
        professionExpenses: 25_000,
        advancePayment1: 3_000,
        advancePayment2: 3_000,
        advancePayment3: 3_000,
        advancePayment4: 3_000,
      },
    ])
    expect(result.advanceSurcharge).toBe(0)
    toPay(result, -195.35)
  })
  it("director with actual expenses", () => {
    const result = compute([
      {
        salary: 0,
        directorPay: 60_000,
        directorContributions: 12_000,
        directorExpenses: 5_000,
        directorTaxWithheld: 10_000,
      },
    ])
    expect(result.people[0].taxableIncome).toBeCloseTo(43_000, 2)
    expect(result.advanceSurcharge).toBeCloseTo(212.54, 1)
    // 4,473.80 in Tax-Calc, which adds the special contribution of 507.99 to a director by default
    toPay(result, 3_965.81)
  })
  it("employee and self-employed partner with two children", () => {
    const result = computeHouseholdTax({
      filingYear: 2026,
      people: [
        { salary: 45_000, taxWithheld: 12_000, socialContributionWithheld: 400 },
        { salary: 0, businessProfit: 50_000, businessContributions: 9_000, businessExpenses: 15_000 },
      ],
      children: { count: 2 },
      municipalRate: 0.08,
    })
    toPay(result, 3_767.56)
  })
  it("couple, one helps the other: the maximum counts the partner's own income", () => {
    const result = compute([
      { salary: 0, businessProfit: 60_000, businessContributions: 12_000, helperPaid: 12_000 },
      { salary: 0, helperPay: 12_000, helperContributions: 2_000 },
    ])
    expect(result.maritalShare).toBeCloseTo(3_960, 2)
    expect(result.people[0].taxableIncome).toBeCloseTo(32_040, 2)
    expect(result.people[1].taxableIncome).toBeCloseTo(13_460, 2)
    expect(result.advanceSurcharge).toBeCloseTo(514.52, 1)
    expect(result.refundableCredits.lowActivity).toBeCloseTo(400, 2)
    toPay(result, 9_229.72)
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

/** Entered by Gaetan in Tax-Calc on 30 December 2026, municipal tax 8% */
describe("same result as Tax-Calc for benefits, shared custody and declaration 2025", () => {
  const compute = (input: Omit<HouseholdInput, "municipalRate">) => computeHouseholdTax({ ...input, municipalRate: 0.08 })
  const matches = (result: ReturnType<typeof compute>, official: number) =>
    expect(Math.abs(result.balance - official)).toBeLessThan(0.05)

  it("year of the marriage, taxed alone with one child: the single parent amount stays", () => {
    const result = compute({ filingYear: 2026, people: [{ salary: 30_000 }], children: { count: 1 }, otherAdult: true })
    matches(result, -3_718.3)
  })
  it("unemployment benefits: the special contribution is due without a salary", () => {
    const result = compute({ filingYear: 2026, people: [{ salary: 0, unemployment: 20_000 }] })
    expect(result.totalTax).toBeCloseTo(107.88, 1)
    expect(result.socialContribution).toBeCloseTo(70.4, 2)
    matches(result, -178.28)
  })
  it("sickness benefits: the special contribution is due without a salary", () => {
    const result = compute({ filingYear: 2026, people: [{ salary: 0, sickness: 24_000, taxWithheld: 2_600 }] })
    expect(result.socialContribution).toBeCloseTo(162.03, 2)
    matches(result, 875.67)
  })
  it("other replacement income: the special contribution is due without a salary", () => {
    const result = compute({ filingYear: 2026, people: [{ salary: 0, otherReplacement: 24_000, taxWithheld: 2_600 }] })
    expect(result.socialContribution).toBeCloseTo(162.03, 2)
    matches(result, 314.29)
  })
  it("salary, unemployment and sickness benefits in the same year", () => {
    const person = { salary: 14_000, unemployment: 6_000, sickness: 5_000, taxWithheld: 2_800, socialContributionWithheld: 80 }
    // One cent of rounding with Tax-Calc
    matches(compute({ filingYear: 2026, people: [person] }), 962.28)
  })
  it("two children in shared custody", () => {
    matches(
      compute({
        filingYear: 2026,
        people: [{ salary: 35_000, taxWithheld: 7_000, socialContributionWithheld: 250 }],
        sharedChildren: { count: 2 },
      }),
      1_478.42,
    )
  })
  it("single employee, filed in 2025", () => {
    matches(
      compute({
        filingYear: 2025,
        people: [{ salary: 45_000, taxWithheld: 12_000, socialContributionWithheld: 400 }],
      }),
      -162.99,
    )
  })
  it("single parent with two children, one under 3, filed in 2025 (version IPP_EX_2025 V_1.8.0)", () => {
    const result = compute({
      filingYear: 2025,
      people: [{ salary: 38_000, taxWithheld: 800, socialContributionWithheld: 300 }],
      children: { count: 2, underThree: 1 },
    })
    expect(result.people[0].taxFreeCredit).toBeCloseTo(5_126, 2)
    expect(result.incomeTax).toBeCloseTo(5_617.5, 2)
    matches(result, -5_236.18)
  })
})

/** Entered by Gaetan in Tax-Calc on 1 January 2027, income 2025, municipal tax 8% */
describe("same result as Tax-Calc, 1 January 2027", () => {
  const balance = (person: HouseholdInput["people"][0]) =>
    computeHouseholdTax({ filingYear: 2026, people: [person], municipalRate: 0.08 }).balance

  it("self-employed with sickness benefits: equal without the special contribution that Tax-Calc adds by default", () => {
    const person = {
      salary: 0,
      businessProfit: 40_000,
      businessContributions: 8_000,
      sickness: 5_000,
      taxWithheld: 700,
      socialContributionWithheld: 20,
    }
    const result = computeHouseholdTax({ filingYear: 2026, people: [person], municipalRate: 0.08 })
    expect(result.socialContribution).toBe(0)
    // Tax-Calc: 7 337.35 to pay, of which 253.95 is that contribution
    expect(Math.abs(result.balance + 7_337.35 - 253.95)).toBeLessThan(0.05)
  })
  it("housing cheque above the tax: the rest is paid out", () => {
    const result = balance({
      salary: 22_000,
      taxWithheld: 2_500,
      socialContributionWithheld: 100,
      housingCheque: { paid: 6_000, firstTenYears: true },
    })
    expect(Math.abs(result - 2_830)).toBeLessThan(0.05)
  })
})

/** Entered by Gaetan in Tax-Calc on 2 January 2027, income 2025, municipal tax 8% */
describe("same result as Tax-Calc, 2 January 2027", () => {
  const balance = (people: HouseholdInput["people"], children = 0) =>
    computeHouseholdTax({ filingYear: 2026, people, municipalRate: 0.08, children: { count: children } }).balance

  it("loan from before 2005: only the first part counts", () => {
    const oldHomeLoan = {
      year: 2000,
      interest: 0,
      capital: 2_290,
      insurance: 0,
      originalAmount: 0,
      isLimited: true,
      children: 0,
      cadastralIncome: 0,
    }
    const result = balance([{ salary: 30_000, taxWithheld: 5_000, socialContributionWithheld: 200, oldHomeLoan }])
    expect(Math.abs(result - 926.52)).toBeLessThan(0.05)
  })
  it("director with a partner without income and two children", () => {
    const pay = { salary: 0, directorPay: 48_000, directorContributions: 9_800, directorTaxWithheld: 9_000 }
    // Tax-Calc adds the special contribution (331.73) to a director by default
    expect(Math.abs(balance([{ ...pay, directorEmployee: true }, { salary: 0 }], 2) - 4_622.96)).toBeLessThan(0.05)
    expect(Math.abs(balance([pay, { salary: 0 }], 2) - 4_954.69)).toBeLessThan(0.05)
  })
  it("trader with a partner without income and three children", () => {
    const trader = { salary: 0, businessProfit: 60_000, businessContributions: 12_000 }
    expect(Math.abs(balance([trader, { salary: 0 }], 3) + 3_498.18)).toBeLessThan(0.05)
  })
})
