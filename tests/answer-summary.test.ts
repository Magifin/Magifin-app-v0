import { describe, expect, it } from "vitest"
import { listAnswers } from "@/lib/answer-summary"
import { withDefaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"
import {
  ACTIVITY_FIELDS,
  EXPENSE_FIELDS,
  fieldLabel,
  OTHER_EXPENSE_FIELDS,
  OTHER_INCOME_GROUPS,
  PROPERTY_FIELDS,
} from "@/lib/wizard/person-fields"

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
const find = (answers: WizardAnswers, label: string) => listAnswers(answers).find((line) => line.label === label)

describe("the list of answers behind a result", () => {
  it("shows the year and the amounts that were typed", () => {
    const answers = wizard()
    expect(find(answers, "Déclaration")?.value).toBe("2026, revenus de 2025")
    expect(find(answers, "Salaire imposable")?.value).toMatch(/^45\s000\s€$/)
    expect(find(answers, "Cotisation spéciale de sécurité sociale")?.value).toMatch(/^400\s€$/)
  })

  it("leaves no amount out", () => {
    const fields = [
      ...ACTIVITY_FIELDS,
      ...OTHER_INCOME_GROUPS.flatMap((group) => group.fields),
      ...PROPERTY_FIELDS,
      ...EXPENSE_FIELDS,
      ...OTHER_EXPENSE_FIELDS,
    ]
    const answers = wizard({
      alsoSelfEmployed: true,
      hasOtherProperty: "Oui",
      you: Object.fromEntries(fields.map((field) => [field.id, 1])),
    })
    const labels = listAnswers(answers).map((line) => line.label)
    for (const field of fields) expect(labels).toContain(fieldLabel(field, answers.taxYear))
  })

  it("marks what was read in a declaration", () => {
    const answers = wizard({
      hasOtherProperty: "Oui",
      documentSteps: ["otherProperty"],
      you: { otherCadastralIncome: 900 },
    })
    const label = "Revenu cadastral des biens non loués, ou loués à un particulier"
    expect(find(answers, label)?.isFromDocument).toBe(true)
    expect(find(answers, "Salaire imposable")?.isFromDocument).toBe(false)
  })

  it("leaves out answers that no longer count", () => {
    const answers = wizard({ pensionSaving: "Non", pensionSavingAmount: 500, partner: { salary: 30_000 } })
    const labels = listAnswers(answers).map((line) => line.label)
    expect(labels).not.toContain("Épargne pension")
    expect(labels.filter((label) => label.startsWith("Salaire imposable"))).toEqual(["Salaire imposable"])
  })
})
