import { describe, expect, it } from "vitest"
import { getIncompleteItems } from "@/lib/optimisations"
import { defaultAnswers, loanInsuranceEffect, type WizardAnswers } from "@/lib/wizard/answers"

const withLoan = (change: Partial<WizardAnswers>): WizardAnswers => ({
  ...defaultAnswers,
  taxYear: 2026,
  status: "Salarie",
  housingStatus: "ProprietaireAvecPret",
  propertyUse: "HabitationPropreUnique",
  hasMortgagePayments: "Oui",
  mortgageYear: 2020,
  mortgageCapital: 9_000,
  mortgageInsuranceYesNo: "Oui",
  mortgageInsuranceCategory: "solde_restant_du",
  ...change,
})
const isAsked = (answers: WizardAnswers) => getIncompleteItems(answers).some(({ id }) => id === "mortgage_insurance")

describe("the insurance of the home loan", () => {
  it("is not asked when the loan already gives the maximum", () => {
    expect(loanInsuranceEffect(withLoan({}))).toBe("alreadyMax")
    expect(isAsked(withLoan({}))).toBe(false)
  })
  it("is not asked for a loan without an advantage", () => {
    expect(loanInsuranceEffect(withLoan({ mortgageYear: 2025 }))).toBe("noAdvantage")
    expect(isAsked(withLoan({ mortgageYear: 2025 }))).toBe(false)
  })
  it("is asked when it can add something, and 0 is an answer", () => {
    expect(isAsked(withLoan({ mortgageCapital: 1_000 }))).toBe(true)
    expect(isAsked(withLoan({ mortgageYear: 2003 }))).toBe(true)
    expect(isAsked(withLoan({ mortgageCapital: 1_000, mortgageInsuranceAnnualPremium: 0 }))).toBe(false)
  })
})
