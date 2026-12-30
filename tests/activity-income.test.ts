import { describe, expect, it } from "vitest"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { getMissingActivityIncome, isStepAnswered } from "@/lib/wizard/open-questions"
import { defaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"

const independent = (you: WizardAnswers["you"], more: Partial<WizardAnswers> = {}): WizardAnswers => ({
  ...defaultAnswers,
  taxYear: 2026,
  status: "Independant",
  householdSituation: "Isole",
  alsoSalary: "Non",
  uncoveredCases: [],
  you,
  ...more,
})

describe("the income of someone who is self-employed", () => {
  it("is asked before going on", () => {
    expect(getMissingActivityIncome(independent({}))).toBeNull()
    expect(isStepAnswered("activity", independent({}))).toBe(false)
    expect(getMissingActivityIncome(independent({ businessContributions: 500 }))).toEqual(["businessProfit"])
    expect(isStepAnswered("activity", independent({ businessContributions: 500 }))).toBe(false)
  })

  it("is asked for every activity that was ticked", () => {
    const answers = independent({ businessProfit: 40000 })
    expect(getMissingActivityIncome(answers, ["business"])).toEqual([])
    expect(getMissingActivityIncome(answers, ["business", "profession"])).toEqual(["professionIncome"])
  })

  it("can be 0", () => {
    expect(getMissingActivityIncome(independent({ professionIncome: 0 }))).toEqual([])
    expect(isStepAnswered("activity", independent({ professionIncome: 0 }))).toBe(true)
  })
})

describe("the tax withheld on a benefit of someone who is self-employed", () => {
  const withheld = (answers: WizardAnswers) => {
    const mapping = mapWizardAnswers(answers)
    if (mapping.status !== "ready") throw new Error(mapping.status)
    return mapping.request.input.people[0].taxWithheld ?? 0
  }
  const activity = { businessProfit: 40000, businessContributions: 8000 }

  it("counts without the page about the salary", () => {
    expect(withheld(independent({ ...activity, sickness: 5000 }, { region: "Wallonie", municipality: "63035", taxesAlreadyPaid: 700 }))).toBe(700)
  })

  it("does not bring back an old amount without a benefit", () => {
    expect(withheld(independent(activity, { region: "Wallonie", municipality: "63035", taxesAlreadyPaid: 700 }))).toBe(0)
  })
})
