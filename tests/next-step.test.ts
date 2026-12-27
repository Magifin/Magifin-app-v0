import { describe, expect, it } from "vitest"
import { NO_PROGRESS, lineKey, type FilingProgress } from "@/lib/filing-progress"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import type { GuideLine, GuideState, TaxReport } from "@/lib/fiscal/belgium/report-types"
import { DECLARATION_STEPS, getNextStep } from "@/lib/next-step"
import { withDefaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"

const complete: Partial<WizardAnswers> = {
  taxYear: 2026,
  region: "Wallonie",
  municipality: "63035",
  status: "Salarie",
  householdSituation: "Isole",
  annualGrossIncome: 45_000,
  taxesAlreadyPaid: 12_000,
  you: { socialContributionWithheld: 400 },
}
const line = (leftCode: string): GuideLine => ({
  leftCode,
  rightCode: null,
  rubric: "",
  label: "",
  you: "1,00",
  partner: null,
})
const lines = [line("1250-11"), line("1286-72")]
const ready: GuideState = {
  status: "ready",
  filingYear: 2026,
  isCouple: false,
  sections: [{ part: 1, page: 1, frame: "IV", title: "", lines }],
  manual: [],
}
const locked: GuideState = { status: "locked", lineCount: 2 }

function next(guide: GuideState | null, progress: Partial<FilingProgress> = {}, changes: Partial<WizardAnswers> = {}) {
  const answers = withDefaultAnswers({ ...complete, ...changes })
  const report = guide && ({ level: "free", opportunities: [], hiddenCount: 0, guide } as unknown as TaxReport)
  return getNextStep({
    id: "a",
    taxYear: 2026,
    answers,
    mapping: mapWizardAnswers(answers),
    report,
    progress: { ...NO_PROGRESS, ...progress },
  })
}

describe("the next step of a declaration", () => {
  it("waits for the calculation", () => expect(next(null)).toBeNull())

  it("asks for a missing answer first, at its own question", () => {
    expect(next(null, {}, { municipality: null })).toMatchObject({ position: 0, label: "Compléter mes réponses" })
    expect(next(ready, { isChecked: true }, { you: {} })).toMatchObject({
      position: 0,
      label: "Compléter mes réponses",
      href: "/wizard?step=revenu&simulationId=a",
    })
  })

  it("then asks to read the answers again, free or paid", () => {
    for (const guide of [locked, ready, { status: "unavailable" } as const]) {
      expect(next(guide)).toMatchObject({ position: 1, label: "Vérifier mes réponses" })
    }
  })

  it("only offers to unlock after that", () => {
    const step = next(locked, { isChecked: true })
    expect(step).toMatchObject({ position: 2, label: "Débloquer pour 29\u00A0€" })
    expect(step?.href).toContain("offer=declaration")
  })

  it("follows the lines that were copied", () => {
    const copied = lines.map(lineKey)
    expect(next(ready, { isChecked: true })).toMatchObject({ position: 2, label: "Finaliser ma déclaration" })
    expect(next(ready, { isChecked: true, copied: copied.slice(1) })).toMatchObject({
      position: 2,
      label: "Finaliser ma déclaration",
      text: "Il reste 1 ligne à recopier dans MyMinfin.",
    })
    expect(next(ready, { isChecked: true, copied })).toMatchObject({ position: 3, label: "Ouvrir MyMinfin" })
  })

  it("is finished once the declaration is sent, until an answer changes", () => {
    const sent = { isChecked: true, isSent: true }
    expect(next(ready, sent)).toMatchObject({ position: DECLARATION_STEPS.length, canBeSent: true })
    expect(next(ready, sent)?.statuses.at(-1)).toBe("Envoyée")
    expect(next(ready, { ...sent, isChecked: false })).toMatchObject({ position: 1, label: "Vérifier mes réponses" })
  })

  it("can only be ticked as sent after the answers were checked, with a list of lines or without one", () => {
    expect(next(ready)?.canBeSent).toBeUndefined()
    expect(next(locked, { isChecked: true })?.canBeSent).toBeUndefined()
    expect(next(ready, { isChecked: true })?.canBeSent).toBe(true)
    expect(next({ status: "unavailable" }, { isChecked: true })?.canBeSent).toBe(true)
  })

  it("does not offer to unlock a year without a list of lines", () =>
    expect(next({ status: "unavailable" }, { isChecked: true })).toMatchObject({ label: "Voir mes résultats" }))

  it("says something below each step", () => {
    for (const isChecked of [false, true]) {
      expect(next(ready, { isChecked })?.statuses).toHaveLength(DECLARATION_STEPS.length)
    }
  })
})
