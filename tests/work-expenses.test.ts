import { describe, expect, it } from "vitest"
import { computeHouseholdTax } from "@/lib/fiscal/belgium/household/compute"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { loadRuleBook } from "@/lib/fiscal/belgium/household/rule-book"
import { SUPPORTED_TAX_YEARS } from "@/lib/fiscal/tax-year"
import { defaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"
import { readAnswers } from "@/lib/wizard/read-answers"
import {
  applyExpenses,
  applyStandard,
  carShare,
  changeExpenses,
  compareExpenses,
  contextOf,
  countExpenses,
  describeExpense,
  describeStandard,
  detailsOf,
  isCalculated,
  type ExpenseDetails,
} from "@/lib/wizard/work-expenses"

const base: WizardAnswers = {
  ...defaultAnswers,
  taxYear: 2026,
  region: "Wallonie",
  municipality: "63035",
  householdSituation: "Isole",
}
const employee: WizardAnswers = { ...base, status: "Salarie", annualGrossIncome: 45_000, taxesAlreadyPaid: 12_000 }
const trader: WizardAnswers = {
  ...base,
  status: "Independant",
  uncoveredCases: [],
  you: { businessProfit: 40_000, businessContributions: 8_000 },
}

const TRADER_EXPENSES: ExpenseDetails = {
  chosen: ["car", "office", "phone", "food", "pros"],
  values: {
    car: { fuel: "petrol", bought: "beforeJuly2023", cost: 6_000, workKm: 12_000, allKm: 20_000, co2: 120 },
    office: { cost: 9_000, area: 15, home: 150 },
    phone: { cost: 900, part: 70 },
    food: { cost: 1_200 },
    pros: { cost: 2_400 },
  },
}
const trip = (values: Record<string, number | string>): ExpenseDetails => ({ chosen: ["trip"], values: { trip: values } })

const counted = (details: ExpenseDetails, taxYear = 2026, isEmployee = true) =>
  countExpenses(details, { taxYear, isEmployee })
const balance = (answers: WizardAnswers) => {
  const mapping = mapWizardAnswers(answers)
  if (mapping.status !== "ready") throw new Error(mapping.status)
  return computeHouseholdTax({ ...mapping.request.input, municipalRate: 0.08 }).balance
}

describe("the share of a car that counts", () => {
  it.each([
    // taxYear, bought, fuel, CO2, share
    [2026, "beforeJuly2023", "petrol", 120, 0.63],
    [2026, "beforeJuly2023", "diesel", 120, 0.6],
    [2026, "beforeJuly2023", "petrol", 180, 0.5],
    [2026, "beforeJuly2023", "petrol", 210, 0.4],
    [2026, "beforeJuly2023", "petrol", 20, 1],
    [2026, "before2018", "diesel", 210, 0.75],
    [2027, "before2018", "diesel", 210, 0.7],
    [2025, "sinceJuly2023", "petrol", 180, 0.5],
    [2026, "sinceJuly2023", "petrol", 60, 0.75],
    [2026, "sinceJuly2023", "diesel", 200, 0.2],
    [2027, "sinceJuly2023", "petrol", 100, 0.5],
    [2027, "since2026", "petrol", 100, 0],
    [2027, undefined, "electric", 0, 1],
  ])("declaration %i, %s, %s, %i g", (taxYear, bought, fuel, co2, share) => {
    expect(carShare(taxYear, bought, fuel, co2)).toBeCloseTo(share, 4)
  })
})

describe("trips to work", () => {
  it.each([
    [2025, "car", 2_700],
    [2025, "bike", 6_300],
    [2026, "bike", 6_480],
    [2027, "bike", 6_660],
    [2027, "car", 2_700],
  ])("declaration %i, %s", (taxYear, mode, amount) => {
    expect(counted(trip({ mode, km: 45, days: 200 }), taxYear)).toBe(amount)
  })

  it("does not count a petrol car bought from 2026", () => {
    expect(counted(trip({ mode: "car", newCar: "yes", km: 45, days: 200 }), 2027)).toBe(0)
    // The question does not exist for an earlier year
    expect(counted(trip({ mode: "car", newCar: "yes", km: 45, days: 200 }), 2026)).toBe(2_700)
  })

  it("takes off the bike allowance, never below zero", () => {
    expect(counted(trip({ mode: "bike", km: 5, days: 100, repaid: 160 }))).toBe(200)
    expect(counted(trip({ mode: "bike", km: 5, days: 100, repaid: 900 }))).toBe(0)
  })
})

describe("adding up", () => {
  it("counts the example of a shop owner", () => {
    expect(counted(TRADER_EXPENSES, 2026, false)).toBe(7_026)
  })

  it("leaves out an expense that is not complete", () => {
    const details: ExpenseDetails = { chosen: ["phone", "learn"], values: { phone: { cost: 900 }, learn: { cost: 300 } } }
    expect(counted(details)).toBe(300)
    expect(describeExpense(details, "phone", { taxYear: 2026, isEmployee: true }).counted).toBeNull()
  })

  it("has rules for every declaration year", () => {
    for (const taxYear of SUPPORTED_TAX_YEARS) expect(counted(TRADER_EXPENSES, taxYear, false)).toBeGreaterThan(5_000)
  })
})

describe("against the standard amount", () => {
  const rule = loadRuleBook(2026)

  it("finds the same choice as the tax calculation, for an employee", () => {
    const answers = changeExpenses(employee, "you", "actualWorkExpenses", () =>
      trip({ mode: "car", km: 100, days: 200, repaid: 700 }),
    )
    expect(answers.you.commutingOther).toBe(700)
    const total = countExpenses(detailsOf(answers, "you", "actualWorkExpenses"), contextOf(answers, "actualWorkExpenses"))
    expect(total).toBe(6_000)
    // 490 of the 700 is only exempt with the standard amount
    const result = compareExpenses(answers, "you", "actualWorkExpenses", total, rule)
    expect(result).toEqual({ standard: 5_930, repaid: 490, helperPaid: 0, net: 5_510, isBetter: false })
    expect(balance(applyExpenses(answers, "you", "actualWorkExpenses"))).toBe(balance(answers))
  })

  it.each([6_400, 6_420, 6_440])("changes the tax only above the standard amount: %i", (total) => {
    const answers = { ...employee, you: { commutingOther: 490 } }
    const { isBetter } = compareExpenses(answers, "you", "actualWorkExpenses", total, rule)!
    const after = balance({ ...answers, you: { ...answers.you, actualWorkExpenses: total } })
    expect(isBetter).toBe(total > 6_420)
    expect(after > balance(answers)).toBe(isBetter)
  })

  it("counts the pay of a helping partner as a real expense", () => {
    const answers: WizardAnswers = { ...trader, householdSituation: "Couple", you: { ...trader.you, helperPaid: 5_000 } }
    expect(compareExpenses(answers, "you", "businessExpenses", 1_000, rule)).toMatchObject({ net: 6_000, isBetter: true })
  })

  it("lowers the tax of the shop owner", () => {
    const answers = applyExpenses(
      changeExpenses(trader, "you", "businessExpenses", () => TRADER_EXPENSES),
      "you",
      "businessExpenses",
    )
    expect(answers.you.businessExpenses).toBe(7_026)
    expect(balance(answers) - balance(trader)).toBeCloseTo(658, 0)
  })
})

describe("changing it later", () => {
  const filled = changeExpenses(trader, "you", "businessExpenses", () => TRADER_EXPENSES)

  it("follows a change once it is used, and not before", () => {
    const withLearn = (details: ExpenseDetails): ExpenseDetails => ({
      chosen: [...details.chosen, "learn"],
      values: { ...details.values, learn: { cost: 100 } },
    })
    expect(changeExpenses(filled, "you", "businessExpenses", withLearn).you.businessExpenses).toBeUndefined()
    const used = applyExpenses(filled, "you", "businessExpenses")
    expect(isCalculated(used, "you", "businessExpenses")).toBe(true)
    expect(changeExpenses(used, "you", "businessExpenses", withLearn).you.businessExpenses).toBe(7_126)
    const standard = applyStandard(used, "you", "businessExpenses")
    expect(standard.you.businessExpenses).toBeUndefined()
    expect(detailsOf(standard, "you", "businessExpenses")).toEqual(TRADER_EXPENSES)
  })

  it("knows an amount that was typed instead", () => {
    const typed = { ...filled, you: { ...filled.you, businessExpenses: 9_000 } }
    expect(isCalculated(typed, "you", "businessExpenses")).toBe(false)
  })

  it("starts from a repayment that is already known, and moves it with the way of travelling", () => {
    const known: WizardAnswers = { ...employee, you: { commutingOther: 300 } }
    const set = (answers: WizardAnswers, values: Record<string, number | string>) =>
      changeExpenses(answers, "you", "actualWorkExpenses", (details) => ({
        chosen: ["trip"],
        values: { trip: { ...details.values.trip, ...values } },
      }))
    const byCar = set(known, { mode: "car" })
    expect(detailsOf(byCar, "you", "actualWorkExpenses").values.trip).toEqual({ mode: "car", repaid: 300 })
    const byTrain = set(byCar, { mode: "public" })
    expect(byTrain.you).toMatchObject({ commutingOther: undefined, commutingPublicTransport: 300 })
    const byBike = set(byTrain, { mode: "bike" })
    expect(byBike.you.commutingPublicTransport).toBeUndefined()
  })

  it("is kept when the simulation is saved, without anything unknown", () => {
    expect(readAnswers(JSON.parse(JSON.stringify(filled)))?.expenseDetails).toEqual(filled.expenseDetails)
    const odd = { you: { businessExpenses: { chosen: ["car", "yacht"], values: { car: { cost: -1, co2: 120, x: 3 } } }, other: 1 } }
    expect(readAnswers({ ...trader, expenseDetails: odd })?.expenseDetails).toEqual({
      you: { businessExpenses: { chosen: ["car"], values: { car: { co2: 120 } } } },
    })
  })
})

describe("the standard amount without an income", () => {
  const rule = (id: string) =>
    ({ business_expenses_rate: 0.3, business_expenses_max: 5930, profession_expenses_max: 5210 })[id] ?? NaN

  it("is explained with its rate and its maximum", () => {
    expect(describeStandard("businessExpenses", rule)).toEqual({
      max: 5930,
      text: "30\u00A0% de votre revenu, avec un maximum de 5\u202F930\u00A0€",
    })
  })

  it("has no single rate for a profession", () => {
    expect(describeStandard("professionExpenses", rule).text).toMatch(/^une partie de votre revenu/)
  })
})
