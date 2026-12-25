import { describe, expect, it } from "vitest"
import { computeHouseholdTax } from "@/lib/fiscal/belgium/household/compute"
import { fiscalRules } from "@/lib/fiscal/belgium/household/rule-book"
import type { HouseholdInput, PersonInput } from "@/lib/fiscal/belgium/household/types"

const single = (person: Partial<PersonInput>, filingYear = 2026): HouseholdInput => ({
  filingYear,
  municipalRate: 0,
  people: [{ salary: 60_000, ...person }],
})
const reductions = (person: Partial<PersonInput>, filingYear = 2026) =>
  computeHouseholdTax(single(person, filingYear)).people[0].reductions
const loan = {
  year: 2003,
  interest: 0,
  capital: 0,
  insurance: 0,
  originalAmount: 59_960,
  children: 0,
  cadastralIncome: 0,
}

describe("home loans from 1989 to 2004", () => {
  it("counts only the first part of the loan", () => {
    // Taxable 54,250: the whole capital falls in the 50% bracket (from 49,840)
    expect(reductions({ oldHomeLoan: { ...loan, capital: 1_000 } }).oldHomeLoan).toBeCloseTo(500, 6)
    const twice = { ...loan, capital: 1_000, originalAmount: 119_920 }
    expect(reductions({ oldHomeLoan: twice }).oldHomeLoan).toBeCloseTo(250, 6)
    // 77,940 with more than three children
    expect(reductions({ oldHomeLoan: { ...twice, children: 5 } }).oldHomeLoan).toBeCloseTo(
      (1_000 * 77_940) / 119_920 / 2,
      6,
    )
  })
  it("limits the capital to 2,290 euros", () => {
    expect(reductions({ oldHomeLoan: { ...loan, capital: 9_000 } }).oldHomeLoan).toBeCloseTo(2_290 / 2, 6)
  })
  it("never uses a rate below 30%", () => {
    const low = reductions({ salary: 14_000, oldHomeLoan: { ...loan, capital: 500 } })
    expect(low.oldHomeLoan).toBeCloseTo(150, 6)
  })
  it("gives 12.5% on interest up to the indexed cadastral income of the home", () => {
    const home = { ...loan, interest: 5_000, cadastralIncome: 1_000 }
    expect(reductions({ oldHomeLoan: home }).oldLoanInterest).toBeCloseTo(2_244.6 * 0.125, 6)
  })
  it("first uses the interest against the income of other property", () => {
    const home = { ...loan, interest: 400, cadastralIncome: 1_000 }
    const both = reductions({ oldHomeLoan: home, otherCadastralIncome: 1_000 })
    expect(both.oldLoanInterest).toBeCloseTo(200, 6)
  })
  it("has a first part for each year and number of children", () => {
    for (const year of [2025, 2026, 2027]) {
      const ids = new Set(fiscalRules(year).map((r) => r.id))
      for (let y = 1989; y <= 2023; y++) {
        for (const children of y < 2005 ? [0, 1, 2, 3, 4] : [0]) {
          expect(ids.has(`loan_part_${y}_${children}`)).toBe(true)
        }
      }
    }
  })
})

describe("loan for another home", () => {
  it("uses the federal long-term savings, after the Walloon advantage", () => {
    const otherHomeLoan = { year: 2015, capital: 1_000, insurance: 0, originalAmount: 150_540 }
    expect(reductions({ otherHomeLoan }).longTermSavings).toBeCloseTo(150, 6)
    const full = reductions({
      longTermSavings: 1_000,
      oldHomeLoan: { ...loan, capital: 9_000 },
    })
    // 2,450 minus the 2,290 already used
    expect(full.longTermSavings).toBeCloseTo(160 * 0.3, 6)
  })
})

describe("rare reductions", () => {
  it("vouchers and ALE cheques share one maximum", () => {
    expect(reductions({ aleCheques: 5_000 }).aleCheques).toBeCloseTo(1_850 * 0.3, 6)
    expect(reductions({ aleCheques: 5_000, serviceVouchers: 150 }).aleCheques).toBeCloseTo((1_850 - 150 * 10.4) * 0.3, 6)
  })
  it("insulation of the roof has a maximum for the home, not for each partner", () => {
    expect(reductions({ roofInsulation: 5_000 }).roofInsulation).toBeCloseTo(1_500, 6)
    const couple = computeHouseholdTax({
      filingYear: 2026,
      municipalRate: 0,
      people: [
        { salary: 50_000, roofInsulation: 10_000 },
        { salary: 50_000, roofInsulation: 10_000 },
      ],
    })
    const total = couple.people.reduce((sum, p) => sum + p.reductions.roofInsulation, 0)
    expect(total).toBeCloseTo(4_020, 6)
  })
  it("listed buildings and social rental", () => {
    expect(reductions({ listedBuilding: 10_000 }).listedBuilding).toBeCloseTo(1_500, 6)
    expect(reductions({ socialRentalWorks: 50_000 }).socialRentalWorks).toBeCloseTo(1_510, 6)
  })
  it("shares of the employer do not add to pension savings", () => {
    expect(reductions({ employerShares: 2_000 }).employerShares).toBeCloseTo(246, 6)
    const both = reductions({ employerShares: 820, pensionSavings: 500 })
    expect(both.pension + both.employerShares).toBeCloseTo(246, 6)
  })
  it("shares of young companies have one maximum, highest rate first", () => {
    const { youngCompanies } = reductions({ smallStartupShares: 60_000, startupShares: 60_000 })
    expect(youngCompanies).toBeCloseTo(60_000 * 0.45 + 40_000 * 0.3, 6)
  })
  it("the loan to a small company is paid back even without tax", () => {
    const { refundableCredits } = computeHouseholdTax(
      single({ salary: 5_000, businessLoanRecent: 10_000, businessLoanOlder: 10_000 }),
    )
    expect(refundableCredits.businessLoan).toBeCloseTo(650, 6)
  })
})
