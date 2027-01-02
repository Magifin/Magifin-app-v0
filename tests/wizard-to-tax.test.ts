import { describe, expect, it } from "vitest"
import { formatAmount, parseAmount } from "@/lib/amount"
import { computeHouseholdTax } from "@/lib/fiscal/belgium/household/compute"
import { mapWizardAnswers, type TaxRequest } from "@/lib/fiscal/belgium/household/from-wizard"
import { buildTaxResult } from "@/lib/fiscal/belgium/household/result"
import { loadRuleBook } from "@/lib/fiscal/belgium/household/rule-book"
import { getIncompleteItems } from "@/lib/optimisations"
import { getAvailableSteps, withDefaultAnswers, type WizardAnswers } from "@/lib/wizard-store"

const wizard = (changes: Partial<WizardAnswers> = {}) =>
  withDefaultAnswers({
    taxYear: 2027,
    region: "Wallonie",
    municipality: "92094",
    status: "Salarie",
    uncoveredCases: [],
    householdSituation: "Isole",
    annualGrossIncome: 45_000,
    ...changes,
  })

function request(changes: Partial<WizardAnswers> = {}): TaxRequest {
  const mapping = mapWizardAnswers(wizard(changes))
  if (mapping.status !== "ready") throw new Error(mapping.message)
  return mapping.request
}

const result = (changes: Partial<WizardAnswers> = {}) => {
  const { input } = request(changes)
  return buildTaxResult({ ...input, municipalRate: 0.08 }, loadRuleBook(input.filingYear))
}

describe("typed amounts", () => {
  it.each([
    ["12.34", 12.34],
    ["12,34", 12.34],
    ["45.000", 45_000],
    ["45 000,50", 45_000.5],
    ["45.000,50", 45_000.5],
    ["22,000", 22_000],
    ["45,000.50", 45_000.5],
    ["1.234.567", 1_234_567],
    ["0,5", 0.5],
    ["0", 0],
  ])("%s", (text, value) => expect(parseAmount(text)).toBe(value))
  it("refuses text that is not an amount", () => {
    for (const text of ["", "abc", "-5", "12a"]) expect(parseAmount(text)).toBeUndefined()
  })
  it("reads back what it shows", () => {
    for (const value of [0, 12.34, 45_000, 1_234_567.89]) expect(parseAmount(formatAmount(value))).toBe(value)
  })
})

describe("from the wizard to the tax engine", () => {
  it("asks for the municipality and the income", () => {
    expect(mapWizardAnswers(wizard({ municipality: null }))).toMatchObject({ stepId: "municipality" })
    expect(mapWizardAnswers(wizard({ annualGrossIncome: 0 }))).toMatchObject({ stepId: "revenu" })
  })
  it("does not calculate other regions or students", () => {
    expect(mapWizardAnswers(wizard({ region: "Bruxelles" })).status).toBe("unsupported")
    expect(mapWizardAnswers(wizard({ status: "Etudiant" })).status).toBe("unsupported")
  })
  it("takes the purchases of a shop off its sales", () => {
    const shop = (you: object) => request({ status: "Independant", annualGrossIncome: 0, you }).input.people[0]
    expect(shop({ businessProfit: 40_000, businessPurchases: 5_000 }).businessProfit).toBe(35_000)
    expect(shop({ businessProfit: 40_000 })).toMatchObject({ businessProfit: 40_000, businessExpenses: undefined })
    // More purchases than sales is a loss
    expect(shop({ businessProfit: 4_000, businessPurchases: 5_000, businessExpenses: 300 })).toMatchObject({
      businessProfit: 0,
      businessExpenses: 1_300,
    })
    expect(shop({ businessProfit: 40_000, businessPurchases: 5_000 })).not.toHaveProperty("businessPurchases")
  })
  it("calculates self-employed work, as the main status or next to a salary", () => {
    const you = { businessProfit: 30_000, starter: 1 }
    const main = request({ status: "Independant", annualGrossIncome: 0, you })
    expect(main.input.people[0]).toMatchObject({ salary: 0, businessProfit: 30_000, starter: true })
    const both = request({ alsoSelfEmployed: true, you })
    expect(both.input.people[0]).toMatchObject({ salary: 45_000, businessProfit: 30_000 })
    // A salary typed on the wrong page does not count, one that was confirmed does
    const mixed = { status: "Independant", annualGrossIncome: 40_000, incomeBracket: "20000-35000", you } as const
    expect(request(mixed).input.people[0]).toMatchObject({ businessProfit: 30_000, salary: 0 })
    expect(request({ ...mixed, alsoSalary: "Oui" }).input.people[0]).toMatchObject({ businessProfit: 30_000, salary: 40_000 })
    // The box is no longer ticked
    expect(request({ you }).input.people[0].businessProfit).toBeUndefined()
  })
  it("asks a director which social security applies, and only then counts the contribution", () => {
    const director = (more: object) =>
      wizard({ status: "Independant", annualGrossIncome: 0, alsoSalary: "Non", you: { directorPay: 60_000, ...more } })
    const missing = (more: object) => getIncompleteItems(director(more)).map((i) => i.id)
    expect(missing({})).toContain("director_status")
    expect(missing({ directorEmployee: 0 })).not.toContain("director_status")
    expect(missing({ directorEmployee: 1 })).toContain("director_contribution")
    // An amount typed before the answer was changed to no does not count
    const { input } = request(director({ directorEmployee: 0, directorContributionWithheld: 300 }))
    expect(input.people[0]).toMatchObject({ directorEmployee: false, directorContributionWithheld: undefined })
  })
  it("shows the page about the salary only after a yes, and after the activity", () => {
    const steps = (changes: Partial<WizardAnswers>) => getAvailableSteps(wizard(changes)).map((step) => step.id)
    expect(steps({ status: "Independant" })).not.toContain("revenu")
    const both = steps({ status: "Independant", alsoSalary: "Oui" })
    expect(both.indexOf("revenu")).toBe(both.indexOf("activity") + 1)
    expect(both.indexOf("activity")).toBe(both.indexOf("children") + 1)
    const employee = steps({ alsoSelfEmployed: true })
    expect(employee.indexOf("activity")).toBe(employee.indexOf("revenu") + 1)
  })
  it("asks a self-employed person for their income", () => {
    expect(mapWizardAnswers(wizard({ status: "Independant", annualGrossIncome: 0 }))).toMatchObject({
      status: "incomplete",
      stepId: "activity",
    })
  })
  it("gives the pay of the helping partner to the other partner", () => {
    const { input } = request({
      status: "Independant",
      householdSituation: "Couple",
      annualGrossIncome: 0,
      you: { businessProfit: 60_000, businessExpenses: 10_000, helperPaid: 15_000 },
      partner: { helperContributions: 1_000 },
    })
    expect(input.people[1]).toMatchObject({ helperPay: 15_000, helperContributions: 1_000 })
    const { input: starting } = request({
      status: "Independant",
      householdSituation: "Couple",
      annualGrossIncome: 0,
      you: { businessProfit: 60_000, helperPaid: 15_000, starter: 1 },
    })
    expect(starting.people[1]).toMatchObject({ helperPay: 15_000, starter: true })
  })
  it("ignores amounts that no longer apply", () => {
    const { input } = request({
      childcare: "Oui",
      childcareCost: 1_000,
      childcareDays: 100,
      serviceVouchers: "Non",
      serviceVouchersAmount: 50,
      pensionSaving: "Non",
      pensionSavingAmount: 500,
      partner: { salary: 30_000 },
    })
    expect(input.childcare).toBeUndefined()
    expect(input.people).toHaveLength(1)
    expect(input.people[0]).toMatchObject({ serviceVouchers: undefined, pensionSavings: undefined })
  })
  it("a couple with one income does not keep the partner's old salary", () => {
    const { input } = request({ householdSituation: "Couple", partner: { salary: 30_000 } })
    expect(input.people[1]?.salary).toBe(0)
  })
  it("shares the home loan between both borrowers", () => {
    const loan: Partial<WizardAnswers> = {
      householdSituation: "CoupleDeuxRevenus",
      partner: { salary: 30_000 },
      housingStatus: "ProprietaireAvecPret",
      propertyUse: "HabitationPropreUnique",
      hasMortgagePayments: "Oui",
      mortgageInterest: 2_000,
      mortgageCapital: 6_000,
    }
    const paid = (year: number) => request({ ...loan, mortgageYear: year }).input.people
    expect(paid(2020).map((p) => p.housingCheque?.paid)).toEqual([4_000, 4_000])
    expect(paid(2010).map((p) => p.housingBonus?.paid)).toEqual([4_000, 4_000])
    expect(paid(2025).some((p) => p.housingCheque || p.housingBonus)).toBe(false)
    // Without the amount borrowed, the old system cannot be calculated
    expect(result({ ...loan, mortgageYear: 2003 }).missing).toContain("oldHousingLoan")
    expect(result({ ...loan, mortgageYear: 1985, mortgageAmount: 50_000 }).missing).toContain("oldHousingLoan")
    const old = result({ ...loan, mortgageYear: 2003, mortgageAmount: 100_000, ownCadastralIncome: 800 })
    expect(old.missing).toEqual([])
    expect(old.savings?.find((s) => s.id === "housing")?.amount).toBeGreaterThan(0)
  })
})

describe("result", () => {
  const family: Partial<WizardAnswers> = {
    children: 2,
    childcare: "Oui",
    childcareCost: 1_500,
    childcareDays: 150,
    pensionSaving: "Oui",
    pensionSavingAmount: 500,
    taxesAlreadyPaid: 12_000,
    donations: 100,
  }
  it("the advantages add up to the difference between both taxes", () => {
    const { baseTax, estimatedTax, savings = [] } = result(family)
    expect(savings.map((s) => s.id)).toEqual(["children", "childcare", "pensionSavings", "donations"])
    expect(baseTax - savings.reduce((sum, s) => sum + s.amount, 0)).toBeCloseTo(estimatedTax, 6)
  })
  it("a recognised handicap has a line of its own, apart from the children", () => {
    const savings = (changes: Partial<WizardAnswers>) => result(changes).savings ?? []
    const amount = (changes: Partial<WizardAnswers>, id: string) => savings(changes).find((s) => s.id === id)?.amount
    const handicap = amount({ children: 2, childrenDisabled: 1, you: { severeDisability: true } }, "disability")
    expect(handicap).toBeGreaterThan(amount({ children: 2, childrenDisabled: 1 }, "disability")!)
    expect(amount({ children: 2, childrenDisabled: 1 }, "children")).toBeCloseTo(amount({ children: 2 }, "children")!, 6)
    expect(amount({ children: 2 }, "disability")).toBeUndefined()
  })
  it("the balance is what was withheld minus what is due", () => {
    const { taxesAlreadyPaid, estimatedTax, socialContribution = 0, refundOrBalance } = result(family)
    expect(taxesAlreadyPaid).toBeCloseTo(12_000, 6)
    expect(refundOrBalance).toBeCloseTo(12_000 - estimatedTax - socialContribution, 6)
  })
  it("lists the amounts still missing", () => {
    const missing = (changes: Partial<WizardAnswers>) => getIncompleteItems(wizard(changes)).map((i) => i.id)
    expect(missing({})).toEqual(["tax_withheld"])
    expect(missing({ taxesAlreadyPaid: 10_000, you: { socialContributionWithheld: 0 } })).toEqual([])
    expect(missing({ children: 1, childcare: "Oui", childcareCost: 500 })).toContain("childcare")
  })
})

describe("household rules used by the wizard", () => {
  it("counts the child supplement of the housing cheque once for a couple", () => {
    const people: Parameters<typeof computeHouseholdTax>[0]["people"] = [
      { salary: 30_000, housingCheque: { paid: 5_000, firstTenYears: true } },
      { salary: 30_000, housingCheque: { paid: 5_000, firstTenYears: true } },
    ]
    const cheque = (count: number) => {
      const result = computeHouseholdTax({ filingYear: 2026, people, municipalRate: 0.08, children: { count } })
      const counted = result.people.map((p) => p.reductions.housingCheque)
      return counted.reduce((total, amount) => total + amount, result.refundableCredits.housingCheque)
    }
    expect(cheque(2) - cheque(0)).toBeCloseTo(250, 6)
  })
})

describe("family change during the year", () => {
  const couple = { householdSituation: "CoupleDeuxRevenus", partner: { salary: 30_000 } } as const
  it("each partner files alone in the year of the marriage", () => {
    expect(request(couple).input.people).toHaveLength(2)
    const { input } = request({ ...couple, marriedThisYear: true })
    expect(input.people).toHaveLength(1)
    expect(input.otherAdult).toBe(true)
  })
  it("passes a foreign salary to the engine", () => {
    const { input } = request({ annualGrossIncome: 0, you: { foreignSalaryNeighbour: 40_000 } })
    expect(input.people[0].foreignSalary?.neighbour).toBe(40_000)
  })
})

describe("a person without income", () => {
  const nothing = { annualGrossIncome: 0, incomeBracket: null }
  it("is asked for an income, or to say there was none", () => {
    expect(mapWizardAnswers(wizard(nothing))).toMatchObject({ status: "incomplete", stepId: "revenu" })
  })
  it("is not asked again when another income is filled in", () => {
    expect(mapWizardAnswers(wizard({ ...nothing, you: { alimonyReceived: 5_000 } })).status).toBe("ready")
    // Dividends alone: the salary may have been forgotten
    expect(mapWizardAnswers(wizard({ ...nothing, you: { dividendTaxWithheld: 300 } })).status).toBe("incomplete")
  })
  it("gets a result of zero", () => {
    expect(result({ ...nothing, noIncome: true })).toMatchObject({ taxableIncome: 0, estimatedTax: 0, refundOrBalance: 0 })
  })
  it("pays nothing with children or as a couple either", () => {
    expect(result({ ...nothing, noIncome: true, children: 2 }).estimatedTax).toBeLessThanOrEqual(0)
    expect(result({ ...nothing, noIncome: true, householdSituation: "Couple" }).estimatedTax).toBe(0)
  })
  it("still counts an income that is filled in", () => {
    expect(request({ noIncome: true }).input).toEqual(request().input)
    expect(request({ ...nothing, noIncome: true, incomeBracket: "20000-35000" }).input).toEqual(
      request({ ...nothing, incomeBracket: "20000-35000" }).input,
    )
  })
})

it("an exact salary replaces the range chosen before", () => {
  expect(request({ incomeBracket: "80000+" })).toEqual(request())
})

describe("a child under 3 with childcare costs (art. 132, 6°)", () => {
  const care = { childcare: "Oui", childcareCost: 2_000, childcareDays: 150 } as const
  const supplements = (changes: Partial<WizardAnswers>) => {
    const { input } = request({ ...care, ...changes })
    return [input.children?.underThree, input.sharedChildren?.underThree]
  }
  it("never adds both advantages for the same child", () => {
    const one = { children: 2, childrenUnderThree: 1 }
    expect(supplements({ ...one, childcareUnderThree: 1 })).toEqual([0, 0])
    expect(supplements({ ...one, childcareUnderThree: 0 })).toEqual([1, 0])
    expect(supplements({ ...one, childcare: "Non" })).toEqual([1, 0])
  })
  it("counts no supplement before the answer, and asks for it", () => {
    const one = { children: 2, childrenUnderThree: 1, ...care }
    expect(supplements(one)).toEqual([0, 0])
    expect(getIncompleteItems(wizard(one)).map((i) => i.id)).toContain("childcare_under_three")
    expect(getIncompleteItems(wizard({ ...one, childcareUnderThree: 0 })).map((i) => i.id)).not.toContain("childcare_under_three")
  })
  it("asks nothing with one child: the costs can only be for that child", () => {
    const only = { children: 1, childrenUnderThree: 1, ...care }
    expect(supplements(only)).toEqual([0, 0])
    expect(supplements({ ...only, childcareUnderThree: 0 })).toEqual([0, 0])
    expect(getIncompleteItems(wizard(only)).map((i) => i.id)).not.toContain("childcare_under_three")
  })
  it("spreads the answer over both kinds of custody", () => {
    const three = { children: 2, childrenUnderThree: 2, sharedChildren: 1, sharedChildrenUnderThree: 1 }
    expect(supplements({ ...three, childcareUnderThree: 1 })).toEqual([1, 1])
    expect(supplements({ ...three, childcareUnderThree: 3 })).toEqual([0, 0])
  })
})
