import { describe, expect, it } from "vitest"
import { getIncompleteItems } from "@/lib/optimisations"
import { getOpenSteps } from "@/lib/wizard/still-open"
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

describe("what is still open on the page about the home", () => {
  const open = (change: Partial<WizardAnswers>) =>
    getOpenSteps(["housing", "propertyUse", "mortgage", "mortgageInsurance"], withLoan(change))[0]?.stepId
  it("leads to the first question that still needs an answer", () => {
    expect(open({ hasMortgagePayments: null })).toBe("mortgage")
    expect(open({ mortgageYear: null })).toBe("mortgage")
    expect(open({ mortgageCapital: null })).toBe("mortgage")
    expect(open({ mortgageInsuranceYesNo: null })).toBe("mortgageInsurance")
    expect(open({ mortgageInsuranceCategory: null })).toBe("mortgageInsurance")
    expect(open({ mortgageCapital: 1_000 })).toBe("mortgageInsurance")
  })
  it("asks for the missing amounts of a question that was asked before", () => {
    const keys = (change: Partial<WizardAnswers>) =>
      getOpenSteps(["mortgage", "mortgageInsurance"], withLoan(change)).map(({ key }) => key)
    expect(keys({ hasMortgagePayments: null, mortgageInsuranceYesNo: null })).toEqual(["mortgage", "mortgageInsurance"])
    expect(keys({ mortgageYear: null })).toContain("mortgage-amount")
  })
  it("has nothing left to ask once the insurance cannot add anything", () => {
    expect(open({})).toBeUndefined()
    expect(open({ mortgageInsuranceYesNo: "Non" })).toBeUndefined()
  })
})
