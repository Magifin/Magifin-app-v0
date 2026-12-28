import { describe, expect, it } from "vitest"
import { defaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"
import { getFirstOpenStepId, getSkippedSteps } from "@/lib/wizard/open-questions"
import { countBeforeResult } from "@/lib/wizard/pages"

/** What a MyMinfin declaration fills in. The commune is not in it. */
const imported: WizardAnswers = {
  ...defaultAnswers,
  taxYear: 2026,
  region: "Wallonie",
  status: "Salarie",
  householdSituation: "Isole",
  annualGrossIncome: 45000,
  importedSteps: ["taxYear", "region", "status", "situation", "revenu"],
}
const completed = imported.importedSteps

describe("going straight to the result", () => {
  it("waits for the commune, then opens on the question itself", () => {
    expect(countBeforeResult(imported, completed, "municipality")).toBe(1)
    expect(countBeforeResult({ ...imported, municipality: "63035" }, completed, "municipality")).toBe(0)
  })

  it("counts every page with a required question nobody has opened", () => {
    expect(countBeforeResult({ ...imported, municipality: "63035" }, ["taxYear", "region"], "municipality")).toBe(3)
    // The commune is on the same page as the region
    expect(countBeforeResult(imported, [], "taxYear")).toBe(4)
  })

  it("also counts the optional questions on the way, for someone who answers them one by one", () => {
    const typed = { ...imported, municipality: "63035", importedSteps: [] }
    expect(countBeforeResult(typed, ["taxYear", "region", "municipality", "status"], "status")).toBe(3)
    expect(countBeforeResult(typed, ["taxYear", "region", "municipality", "status", "situation"], "children")).toBe(1)
    // Never between someone and a result that is ready
    expect(countBeforeResult(typed, [...completed, "municipality"], "revenu")).toBe(0)
  })
})

describe("the questions that were skipped", () => {
  const ids = (answers: WizardAnswers, done?: string[]) => getSkippedSteps(answers, done).map(({ id }) => id)

  it("lists the ones without an answer, and the optional ones that were never opened", () => {
    const answers = { ...imported, municipality: "63035" }
    expect(ids(answers, completed)).toEqual(expect.arrayContaining(["housing", "children", "expenses"]))
    expect(ids(answers, completed)).not.toContain("municipality")
  })

  it("does not ask again for the optional ones in a saved simulation", () => {
    expect(ids(imported)).not.toContain("expenses")
  })

  it("opens the first one again, before an amount that is missing in an answered question", () => {
    const answers: WizardAnswers = { ...imported, municipality: "63035", childcare: "Oui", children: 1 }
    expect(getFirstOpenStepId(answers, [...completed, "municipality"])).toBe("children")
    expect(getFirstOpenStepId(answers, [...completed, "municipality", "children"])).toBe("otherIncome")
  })
})
