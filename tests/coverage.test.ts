import { describe, expect, it } from "vitest"
import { NOT_COVERED_YET, PEOPLE, REGIONS, UNCOVERED_CASES } from "@/lib/coverage"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { readAnswers } from "@/lib/wizard/read-answers"
import { isStepAnswered } from "@/lib/wizard/open-questions"
import { type Region, type Status, withDefaultAnswers, type WizardAnswers } from "@/lib/wizard-store"

const isCalculated = (changes: Partial<WizardAnswers>) =>
  mapWizardAnswers(
    withDefaultAnswers({ taxYear: 2026, region: "Wallonie", municipality: "63035", status: "Salarie", uncoveredCases: [], ...changes }),
  ).status !== "unsupported"

// Opening a region or a group of people changes the tax engine and lib/coverage.ts together
describe("what the site says about who can use Magifin", () => {
  it.each(Object.entries(REGIONS))("%s", (region, { isCovered }) =>
    expect(isCalculated({ region: region as Region })).toBe(isCovered),
  )
  it.each(Object.entries(PEOPLE))("%s", (status, { isCovered }) =>
    expect(isCalculated({ status: status as Status })).toBe(isCovered),
  )
  it("names what is not available yet", () =>
    expect(NOT_COVERED_YET).toBe(
      "Le calcul n'est pas encore disponible à Bruxelles et en Flandre, ni pour les étudiants.",
    ))
})

describe("the situations of independents that are not calculated yet", () => {
  const trader = (changes: Partial<WizardAnswers> = {}) =>
    withDefaultAnswers({
      taxYear: 2026,
      region: "Wallonie",
      municipality: "63035",
      status: "Independant",
      alsoSalary: "Non",
      householdSituation: "Couple",
      you: { businessProfit: 40_000 },
      ...changes,
    })

  it("gives no amount before the question is answered", () => {
    expect(mapWizardAnswers(trader())).toMatchObject({ status: "incomplete", stepId: "activity" })
    expect(isStepAnswered("activity", trader())).toBe(false)
    expect(isStepAnswered("activity", trader({ uncoveredCases: [] }))).toBe(true)
    expect(mapWizardAnswers(trader({ uncoveredCases: [] })).status).toBe("ready")
  })
  it.each(UNCOVERED_CASES.map(({ id, label }) => [id, label] as const))("gives no amount for %s, and says why", (id, label) => {
    const mapping = mapWizardAnswers(trader({ uncoveredCases: [id] }))
    expect(mapping.status).toBe("unsupported")
    expect(mapping).toHaveProperty("message", expect.stringContaining(label))
  })
  it("asks someone who also works as self-employed, and nobody else", () => {
    expect(isCalculated({ uncoveredCases: null, annualGrossIncome: 45_000, householdSituation: "Isole" })).toBe(true)
    const both = trader({ status: "Salarie", annualGrossIncome: 45_000, alsoSelfEmployed: true })
    expect(mapWizardAnswers(both)).toMatchObject({ status: "incomplete", stepId: "activity" })
  })
  it("does not stop a single person for a partner who helps", () =>
    expect(mapWizardAnswers(trader({ householdSituation: "Isole", uncoveredCases: ["attributedShare"] })).status).toBe("ready"))
  it("keeps the answer when it is saved, without unknown values", () => {
    expect(readAnswers({ uncoveredCases: ["sport", "x"] })?.uncoveredCases).toEqual(["sport"])
    expect(readAnswers({})?.uncoveredCases).toBeNull()
    expect(readAnswers({ uncoveredCases: "sport" })).toBeNull()
  })
})
