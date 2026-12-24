import { describe, expect, it } from "vitest"
import { computeBelgiumTax } from "@/lib/fiscal/belgium/engine"
import { mapWizardAnswersToTaxInput } from "@/lib/fiscal/belgium/mappers/wizardToTaxInput"
import { computeOptimizationsFromAnswers } from "@/lib/computeOptimizationsFromAnswers"
import {
  UnsupportedFiscalYearError,
  getChildSupplement,
  getPensionCredit,
  getServiceVouchersCredit,
} from "@/lib/fiscal/belgium/rules/year-rules"
import type { WizardAnswers } from "@/lib/wizard-store"

// 45,930 - 5,930 of work expenses = 40,000 taxable in declaration 2026
const base = { fiscalYear: 2026, region: "wallonia" as const, salaryIncome: 45_930, dependents: 0 }

// Expected values are worked out by hand from the rules sheet, not from the engine.
describe("income tax, declaration 2026, Wallonia", () => {
  it.each([
    [0, 12_238.34], // (14,112 - 2,727.50) x 1.075
    [1, 11_629.35], // (14,112 - 3,294) x 1.075
    [2, 10_619.93], // (14,112 - 4,233) x 1.075
    [3, 7_930.28], // (14,112 - 6,735) x 1.075
    [4, 4_770.31], // (14,112 - 9,674.50) x 1.075
  ])("%i children", (dependents, expected) => {
    expect(computeBelgiumTax({ ...base, dependents }).estimatedTax).toBeCloseTo(expected, 1)
  })

  it("gives no tax on a low income", () => {
    expect(computeBelgiumTax({ ...base, salaryIncome: 12_000 }).estimatedTax).toBe(0)
  })
})

describe("rules change with the year", () => {
  it("declaration 2027 uses its own amounts", () => {
    // 46,070 - 6,070 = 40,000 taxable; 4,180 + 5,116 + 4,720.50 - 2,887.50 = 11,129
    const { estimatedTax } = computeBelgiumTax({ ...base, fiscalYear: 2027, salaryIncome: 46_070 })
    expect(estimatedTax).toBeCloseTo(11_963.68, 1)
  })

  it("refuses a year without rules", () => {
    expect(() => computeBelgiumTax({ ...base, fiscalYear: 2030 })).toThrow(UnsupportedFiscalYearError)
  })

  it("child supplements", () => {
    expect(getChildSupplement(3, 2025)).toBe(11_090)
    expect(getChildSupplement(6, 2026)).toBe(18_510 + 2 * 7_070)
  })
})

describe("pension savings", () => {
  it.each([
    [2024, 990, 297],
    [2025, 1_020, 306],
    [2026, 1_050, 315],
    [2026, 1_100, 275],
    [2027, 1_350, 337.5],
    [2027, 2_000, 337.5],
    [2027, 0, 0],
  ])("declaration %i, %i euros", (year, paid, expected) => {
    expect(getPensionCredit(paid, year)).toBeCloseTo(expected, 2)
  })
})

describe("service vouchers", () => {
  it("Wallonia: 0.90 per voucher, 150 at most", () => {
    expect(getServiceVouchersCredit(100, "wallonia")).toBeCloseTo(90, 2)
    expect(getServiceVouchersCredit(163, "wallonia")).toBeCloseTo(135, 2)
  })
  it("no reduction in Flanders", () => {
    expect(getServiceVouchersCredit(163, "flanders")).toBe(0)
  })
})

describe("wizard answers", () => {
  const answers = {
    taxYear: 2027,
    region: "Wallonie",
    annualGrossIncome: 45_000,
    children: 0,
    childcare: "Oui",
    childcareCost: 1_000,
    serviceVouchers: "Oui",
    serviceVouchersAmount: 150,
    pensionSaving: "Oui",
    pensionSavingAmount: 1_050,
    taxesAlreadyPaid: 0,
  } as unknown as WizardAnswers

  it("ignores childcare left over after going back to 0 children", () => {
    expect(mapWizardAnswersToTaxInput(answers)?.childcareCost).toBe(0)
  })
  it("gives no result for a year without rules", () => {
    expect(mapWizardAnswersToTaxInput({ ...answers, taxYear: 2030 })).toBeNull()
  })
  it("suggests nothing more when both ceilings are reached", () => {
    const ids = computeOptimizationsFromAnswers(answers).optimisations.upgrade.map((u) => u.id)
    expect(ids).not.toContain("service_vouchers_upgrade")
    expect(ids).not.toContain("pension_upgrade")
  })
})
