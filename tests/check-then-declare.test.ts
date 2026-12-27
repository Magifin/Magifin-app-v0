import { describe, expect, it } from "vitest"
import { amountEdit, applyAmounts, type AmountId } from "@/lib/answer-edit"
import { reviewAnswers } from "@/lib/answer-review"
import { listAnswers } from "@/lib/answer-summary"
import {
  FOREIGN_ACCOUNTS,
  NO_PROGRESS,
  countLines,
  lineKey,
  manualKey,
  readFilingProgress,
  type FilingProgress,
} from "@/lib/filing-progress"
import type { FilingGuide } from "@/lib/fiscal/belgium/report-types"
import { buildResumeUrl } from "@/lib/resume-url"
import { WIZARD_STEPS, withDefaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"

const wizard = (changes: Partial<WizardAnswers> = {}) =>
  withDefaultAnswers({
    taxYear: 2026,
    region: "Wallonie",
    municipality: "63035",
    status: "Salarie",
    householdSituation: "Isole",
    annualGrossIncome: 45_000,
    taxesAlreadyPaid: 12_000,
    you: { socialContributionWithheld: 400 },
    ...changes,
  })
const couple = wizard({
  householdSituation: "CoupleDeuxRevenus",
  partner: { salary: 30_000, taxWithheld: 5_200, socialContributionWithheld: 200, pensionSavings: 900 },
  pensionSaving: "Oui",
  children: 2,
  childcare: "Non",
})
const rowsOf = (answers: WizardAnswers) => reviewAnswers(answers, "Herve").flatMap(({ rows }) => rows)

describe("reading the answers again", () => {
  it("shows every answer that counts, once", () => {
    for (const answers of [wizard(), couple]) {
      const shown = rowsOf(answers)
        .filter((row) => row.state === "filled")
        .flatMap(({ value, you, partner }) => [value, you, partner])
        .filter((value) => value !== undefined && value !== null)
      expect(shown.sort()).toEqual(listAnswers(answers, "Herve").map(({ value }) => value).sort())
    }
  })

  it("has a place for every question", () => {
    const all = wizard({
      status: "Independant",
      alsoSalary: "Oui",
      children: 1,
      childcare: "Non",
      serviceVouchers: "Non",
      pensionSaving: "Non",
      housingStatus: "ProprietaireAvecPret",
      propertyUse: "Autre",
      hasMortgagePayments: "Non",
      mortgageInsuranceYesNo: "Non",
      hasOtherProperty: "Non",
      hasDividends: "Non",
      you: { businessProfit: 10_000 },
    })
    const steps = new Set(rowsOf(all).map(({ stepId }) => stepId))
    expect(WIZARD_STEPS.map(({ id }) => id).filter((id) => !steps.has(id))).toEqual([])
  })

  it("puts the amounts of a couple side by side", () => {
    const rows = rowsOf(couple)
    expect(rows.find((row) => row.name === "Salaire imposable")).toMatchObject({
      you: expect.stringMatching(/^45\s000\s€$/),
      partner: expect.stringMatching(/^30\s000\s€$/),
    })
    expect(rows.find((row) => row.name === "Épargne pension")).toMatchObject({ you: null, partner: expect.any(String) })
    expect(rowsOf(wizard()).every((row) => row.value !== undefined)).toBe(true)
  })

  it("shows what was answered with no, and what is still missing", () => {
    const rows = rowsOf(wizard({ hasOtherProperty: "Non", serviceVouchers: "Oui" }))
    expect(rows.find((row) => row.name === "Autres biens immobiliers")).toMatchObject({ value: "Non", state: "none" })
    expect(rows.find((row) => row.stepId === "services")).toMatchObject({ state: "missing" })
    expect(rowsOf(couple).some((row) => row.name === "Personnes à charge")).toBe(false)
  })

  it("shows one line when only one amount of a couple is missing", () => {
    const partner = { ...couple.partner, socialContributionWithheld: undefined }
    const lines = rowsOf({ ...couple, partner }).filter((row) => row.name === "Cotisation spéciale de sécurité sociale")
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ you: expect.stringMatching(/^400/), partner: null, missingFor: ["partner"] })
    expect(lines[0].edit?.boxes).toHaveLength(2)
    const neither = { ...couple, partner, you: { ...couple.you, socialContributionWithheld: undefined } }
    const both = rowsOf(neither).filter((row) => row.name === "Cotisation spéciale de sécurité sociale")
    expect(both).toHaveLength(1)
    expect(both[0].missingFor).toEqual(["you", "partner"])
  })

  it("comes back to the same page after a change", () => {
    expect(buildResumeUrl("pension", "sim", "remplir")).toBe("/wizard?step=pension&simulationId=sim&retour=remplir")
  })
})

describe("changing an amount on the page", () => {
  const change = (answers: WizardAnswers, id: AmountId, ...values: (number | undefined)[]) =>
    applyAmounts(answers, id, amountEdit(answers, id)!.boxes.map((box, i) => ({ ...box, value: values[i] })))

  it("stores it where the questionnaire keeps it", () => {
    expect(change(wizard(), "taxWithheld", 12_100)).toEqual(wizard({ taxesAlreadyPaid: 12_100 }))
    expect(change(wizard(), "donations", 300)).toEqual(wizard({ donations: 300 }))
    const changed = change(couple, "pensionSavings", 500, 950)
    expect(changed.pensionSavingAmount).toBe(500)
    expect(changed.partner).toEqual({ ...couple.partner, pensionSavings: 950 })
  })

  it("shows the same amounts as the line", () => {
    expect(amountEdit(couple, "salary")?.boxes).toEqual([
      { person: "you", value: 45_000 },
      { person: "partner", value: 30_000 },
    ])
    expect(amountEdit(wizard(), "salary")?.boxes).toHaveLength(1)
  })

  it("can empty an amount, which is then missing again", () => {
    const withDays = wizard({ children: 1, childcare: "Oui", childcareCost: 1_500, childcareDays: 190 })
    const row = rowsOf(change(withDays, "childcareDays", undefined)).find(({ name }) => name === "Jours de garde")
    expect(row).toMatchObject({ state: "missing", edit: { id: "childcareDays" } })
  })

  it("no longer says it was read in a document", () => {
    const read = wizard({ documentSteps: ["revenu", "expenses"] })
    expect(change(read, "salary", 46_000).documentSteps).toEqual(["expenses"])
  })

  it("leaves choices to the questionnaire", () => {
    for (const row of rowsOf(couple)) {
      if (["Situation", "Statut", "Région", "Commune"].includes(row.name)) expect(row.edit).toBeNull()
    }
    expect(amountEdit(couple, "publicServant")).toBeNull()
  })
})

describe("how far someone is", () => {
  const line = { leftCode: "1-1", rightCode: "2-2", rubric: "A", label: "Salaire", you: "45.000,00", partner: null }
  const guide: FilingGuide = {
    status: "ready",
    filingYear: 2026,
    isCouple: true,
    sections: [{ part: 1, page: 4, frame: "IV", title: "", lines: [line] }],
    manual: [{ id: "starter", text: "" }, { id: FOREIGN_ACCOUNTS, text: "" }],
  }
  const at = (changes: Partial<FilingProgress>) => ({ ...NO_PROGRESS, ...changes })

  it("only counts accounts abroad for someone who has them", () => {
    expect(countLines(guide, at({}))).toEqual({ total: 2, done: 0 })
    expect(countLines(guide, at({ hasForeignAccounts: false }))).toEqual({ total: 2, done: 0 })
    expect(countLines(guide, at({ hasForeignAccounts: true }))).toEqual({ total: 3, done: 0 })
    expect(countLines({ status: "locked", lineCount: 2 }, at({ hasForeignAccounts: true })).total).toBe(3)
  })

  it("asks to copy a line again when its amount changed", () => {
    const copied = [lineKey(line), manualKey(guide.manual[0])]
    expect(countLines(guide, at({ copied })).done).toBe(2)
    const changed = { ...guide, sections: [{ ...guide.sections[0], lines: [{ ...line, you: "46.000,00" }] }] }
    expect(countLines(changed, at({ copied })).done).toBe(1)
  })

  it("only accepts valid progress", () => {
    const valid = at({ isChecked: true, hasForeignAccounts: false, copied: ["a", "b"] })
    // Progress saved before the last step could be ticked
    expect(readFilingProgress(valid)).toEqual({ ...valid, isSent: false })
    expect(readFilingProgress({ ...valid, isSent: true })).toEqual({ ...valid, isSent: true })
    expect(readFilingProgress({ ...valid, isSent: false, extra: 1 })).toEqual({ ...valid, isSent: false })
    for (const wrong of [null, "x", {}, { ...valid, oldest: "x" }, { ...valid, isSent: "x" }, { ...valid, copied: [1] }, { ...valid, copied: ["a".repeat(121)] }, { ...valid, copied: Array(301).fill("a") }]) {
      expect(readFilingProgress(wrong)).toBeNull()
    }
  })
})
