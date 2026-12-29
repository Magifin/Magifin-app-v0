import { describe, expect, it } from "vitest"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { withDefaultAnswers } from "@/lib/wizard/answers"
import { confirmImport, reviewLines, type ImportedAnswers } from "@/lib/wizard/import"
import { isFilledIn } from "@/lib/wizard/open-questions"
import { countBeforeResult } from "@/lib/wizard/pages"
import { readAnswers } from "@/lib/wizard/read-answers"
import { amountsYear, keepForYear, markChecked } from "@/lib/wizard/year-change"

const place = { region: "Wallonie", municipality: "63035" } as const
const answers = withDefaultAnswers({
  ...place,
  taxYear: 2025,
  status: "Salarie",
  householdSituation: "Isole",
  annualGrossIncome: 40000,
  taxesAlreadyPaid: 9000,
  hasDividends: "Non",
  serviceVouchers: "Non",
  pensionSaving: "Oui",
  pensionSavingAmount: 990,
  marriedThisYear: true,
})
const done = ["taxYear", "region", "municipality", "status", "situation", "children", "revenu", "otherIncome", "services", "pension", "expenses"]

describe("another declaration year", () => {
  it("does not ask anything while no amount was given", () => {
    expect(amountsYear(withDefaultAnswers({ ...place, taxYear: 2025, status: "Salarie" }), done)).toBeNull()
    expect(amountsYear(answers, done)).toBe(2024)
  })

  it("gives no result before every kept answer was checked", () => {
    const kept = keepForYear(answers, done, 2026)
    expect(kept).toMatchObject({ taxYear: 2026, annualGrossIncome: 40000, marriedThisYear: false })
    expect(kept.earlierAnswers).toEqual({
      incomeYear: 2024,
      stepIds: ["status", "situation", "children", "revenu", "otherIncome", "services", "pension", "expenses"],
    })
    expect(mapWizardAnswers(kept)).toMatchObject({ status: "incomplete", stepId: "status" })
    expect(countBeforeResult(kept, ["taxYear", "region", "municipality"], "taxYear")).toBeGreaterThan(3)

    const main = markChecked(kept, ["status", "situation", "children", "revenu"])
    expect(mapWizardAnswers(main)).toMatchObject({ status: "incomplete", stepId: "otherIncome" })
    expect(countBeforeResult(main, done.slice(0, 7), "revenu")).toBe(2)
    const all = markChecked(main, ["otherIncome", "services", "pension", "expenses"])
    expect(all.earlierAnswers).toBeNull()
    expect(mapWizardAnswers(all).status).toBe("ready")
  })

  it("also checks an amount on a question that nobody opened, like one that a document filled in", () => {
    const imported = { ...answers, hasDividends: null, you: { ...answers.you, commutingOther: 650 }, donations: 100 }
    const kept = keepForYear(imported, ["status", "situation", "revenu"], 2026)
    expect(kept.earlierAnswers?.stepIds).toEqual(expect.arrayContaining(["otherIncome", "expenses"]))
    expect(kept.earlierAnswers?.stepIds).not.toContain("children")
    expect(isFilledIn("otherIncome", kept)).toBe(true)
    expect(isFilledIn("otherIncome", { ...kept, you: answers.you })).toBe(false)
  })

  it("knows that untouched amounts still are the ones of the first year", () => {
    const kept = keepForYear(answers, done, 2026)
    expect(amountsYear(kept, [])).toBe(2024)
    expect(keepForYear(kept, [], 2025).earlierAnswers).toBeNull()
    expect(keepForYear(kept, [], 2027).earlierAnswers?.incomeYear).toBe(2024)
    // Checked for 2025 in the meantime
    expect(amountsYear(markChecked(kept, ["revenu"]), ["revenu"])).toBe(2025)
  })

  it("is read back from a saved simulation, and refuses anything else", () => {
    const kept = keepForYear(answers, done, 2026)
    expect(readAnswers(JSON.parse(JSON.stringify(kept)))?.earlierAnswers).toEqual(kept.earlierAnswers)
    expect(readAnswers({ ...kept, earlierAnswers: { incomeYear: "x", stepIds: [] } })).toBeNull()
    expect(readAnswers({ ...kept, earlierAnswers: { incomeYear: 2024, stepIds: ["nothing"] } })?.earlierAnswers).toBeNull()
  })

  it("also asks to check them when a document of another year is added", () => {
    const imported: ImportedAnswers = {
      filingYear: 2026,
      choices: { status: "Salarie", householdSituation: "Isole" },
      facts: [{ label: "Statut", value: "Salarié(e)", stepId: "status" }, { label: "Situation", value: "Isolé(e)", stepId: "situation" }],
      amounts: [{ label: "Salaire imposable", value: 45000, unit: "€", slot: { person: "you", field: "salary" }, stepId: "revenu" }],
      toCheck: [],
      notUsed: [],
      unsure: 0,
    }
    const started = { answers, answeredSteps: done, isSaved: false }
    const lines = reviewLines(imported, 2026, started)
    expect(lines[0]).toMatchObject({ existing: undefined, current: 45000 })
    const { answers: next, openSteps } = confirmImport(imported, 2026, lines, [], started)
    expect(next).toMatchObject({ taxYear: 2026, annualGrossIncome: 45000, pensionSavingAmount: 990 })
    expect(next.earlierAnswers?.incomeYear).toBe(2024)
    expect(next.earlierAnswers?.stepIds).toContain("pension")
    expect(next.earlierAnswers?.stepIds).not.toContain("revenu")
    expect(openSteps).toContain("pension")
  })
})
