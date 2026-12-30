import { describe, expect, it } from "vitest"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { WIZARD_STEPS, getAvailableSteps, withDefaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"
import { isSalaryMissing, isStepAnswered } from "@/lib/wizard/open-questions"
import {
  FIRST_RESULT,
  countBeforeResult,
  declineTheRest,
  getAnsweredSteps,
  getNextStepId,
  getPageOf,
  getPages,
  getPreviousStepId,
} from "@/lib/wizard/pages"
import {
  DIVIDEND_FIELDS,
  EXPENSE_FIELDS,
  OTHER_EXPENSE_FIELDS,
  OTHER_INCOME_GROUPS,
} from "@/lib/wizard/person-fields"
import { EXPENSE_TOPICS, INCOME_TOPICS } from "@/lib/wizard/topics"

/** Declaration 2026, with enough answers for a result */
const wizard = (changes: Partial<WizardAnswers> = {}) =>
  withDefaultAnswers({
    taxYear: 2026,
    region: "Wallonie",
    municipality: "63035",
    status: "Salarie",
    uncoveredCases: [],
    householdSituation: "Isole",
    annualGrossIncome: 45_000,
    ...changes,
  })

const PEOPLE: Record<string, WizardAnswers> = {
  employee: wizard(),
  "employee who is also self-employed": wizard({ alsoSelfEmployed: true }),
  "self-employed": wizard({ status: "Independant", annualGrossIncome: 0, alsoSalary: "Non", you: { businessProfit: 40_000 } }),
  "self-employed with a salary": wizard({ status: "Independant", alsoSalary: "Oui", you: { businessProfit: 40_000 } }),
  pensioner: wizard({ status: "Retraite", annualGrossIncome: 0, you: { pension: 20_000 } }),
  "someone on benefits": wizard({ status: "Allocation", annualGrossIncome: 0, you: { unemployment: 20_000 } }),
  "owner with children": wizard({ children: 2, housingStatus: "ProprietaireAvecPret" }),
}

/** Every stop of someone who only clicks on "Suivant" */
function walk(answers: WizardAnswers) {
  const stops: string[] = []
  for (let at: string | null = "taxYear"; at && stops.length < 30; at = getNextStepId(at, answers, true)) stops.push(at)
  return stops
}

describe("the pages of the questionnaire", () => {
  it.each(Object.entries(PEOPLE))("ask each question once, %s", (_, answers) => {
    const asked = getPages(answers).flatMap(({ stepIds }) => stepIds)
    expect(asked).toEqual(getAvailableSteps(answers).map(({ id }) => id))
    expect(new Set(asked).size).toBe(asked.length)
    const pageIds = getPages(answers).map(({ id }) => id)
    expect(new Set(pageIds).size).toBe(pageIds.length)
  })

  it("can ask every question", () => {
    const asked = new Set(Object.values(PEOPLE).flatMap((answers) => getPages(answers).flatMap(({ stepIds }) => stepIds)))
    expect(WIZARD_STEPS.filter(({ id }) => !asked.has(id))).toEqual([])
  })

  it.each(Object.entries(PEOPLE))("lead to every page, with the first result after the main ones, %s", (_, answers) => {
    const pages = getPages(answers)
    const stops = walk(answers)
    const main = pages.filter(({ group }) => group === "main")
    expect(stops.indexOf(FIRST_RESULT)).toBe(main.length)
    expect(stops.filter((id) => id !== FIRST_RESULT)).toEqual(pages.map(({ stepIds }) => stepIds[0]))
    // And back, over the same pages
    for (let i = 1; i < stops.length; i++) expect(getPreviousStepId(stops[i], answers, true)).toBe(stops[i - 1])
  })

  it("ask for the main income first", () => {
    const names = (answers: WizardAnswers) =>
      getPages(answers).filter(({ group }) => group === "main").map(({ name }) => name).slice(4)
    expect(names(PEOPLE.employee)).toEqual(["Salaire"])
    expect(names(PEOPLE["employee who is also self-employed"])).toEqual(["Salaire", "Revenus d'indépendant"])
    expect(names(PEOPLE["self-employed"])).toEqual(["Revenus d'indépendant"])
    expect(names(PEOPLE["self-employed with a salary"])).toEqual(["Revenus d'indépendant", "Salaire"])
    expect(names(PEOPLE.pensioner)).toEqual(["Pension", "Impôt retenu"])
  })

  it("show no first result without an income, or to someone who saw the results", () => {
    expect(getNextStepId("revenu", wizard({ annualGrossIncome: 0 }), true)).toBe("otherIncome")
    expect(getNextStepId("revenu", wizard({ annualGrossIncome: 0, noIncome: true }), true)).toBe(FIRST_RESULT)
    expect(getNextStepId("revenu", wizard(), false)).toBe("otherIncome")
    expect(getPreviousStepId("otherIncome", wizard(), false)).toBe("revenu")
  })

  it("do not pass an empty salary page, unless another income explains it", () => {
    const empty = { annualGrossIncome: 0 }
    expect(isSalaryMissing(wizard(empty))).toBe(true)
    expect(isStepAnswered("revenu", wizard(empty))).toBe(false)
    expect(isSalaryMissing(wizard())).toBe(false)
    expect(isSalaryMissing(wizard({ ...empty, incomeBracket: "20000-35000" }))).toBe(false)
    expect(isSalaryMissing(wizard({ ...empty, noIncome: true }))).toBe(false)
    expect(isSalaryMissing(wizard({ ...empty, you: { unemployment: 9_000 } }))).toBe(false)
    // Work as self-employed is not the salary that was announced
    const both = { ...empty, status: "Independant" as const, alsoSalary: "Oui" as const, you: { businessProfit: 30_000 } }
    expect(isSalaryMissing(wizard(both))).toBe(true)
  })

  it("open a question of an older draft on the page it moved to", () => {
    for (const { id, page } of WIZARD_STEPS) {
      const answers = wizard({ children: 1, housingStatus: "ProprietaireAvecPret", alsoSelfEmployed: true })
      expect(getPageOf(id, answers)).toMatchObject({ id: page })
    }
    // The question itself is gone, but the page is still there
    expect(getPageOf("mortgage", wizard()).id).toBe("home")
    expect(getPageOf("childcare", wizard()).id).toBe("expenses")
    expect(getPageOf("revenu", PEOPLE["self-employed"]).id).toBe("activity")
  })
})

describe("leaving a page", () => {
  const expenses = getPageOf("services", wizard())

  it("answers nothing when it is passed", () => {
    expect(getAnsweredSteps(expenses, wizard())).toEqual([])
  })

  it("keeps the questions without an answer open", () => {
    expect(getAnsweredSteps(expenses, wizard({ serviceVouchers: "Non" }))).toEqual(["services"])
    expect(getAnsweredSteps(expenses, wizard({ serviceVouchers: "Non", pensionSaving: "Non" }))).toEqual(expenses.stepIds)
  })
})

it("counts the pension before the first result, until there is an income", () => {
  const pensioner = wizard({ status: "Retraite", annualGrossIncome: 0 })
  const completed = ["taxYear", "region", "municipality", "status", "situation", "children"]
  expect(countBeforeResult(pensioner, completed, "otherIncome")).toBe(2)
  expect(countBeforeResult({ ...pensioner, you: { pension: 20_000 } }, completed, "otherIncome")).toBe(1)
  expect(countBeforeResult({ ...pensioner, you: { pension: 20_000 } }, [...completed, "otherIncome"], "revenu")).toBe(0)
})

it("asks someone on benefits for the benefit first, and then for the tax withheld", () => {
  const answers = wizard({ status: "Allocation", annualGrossIncome: 0 })
  const main = getPages(answers).filter(({ group }) => group === "main")
  expect(main.slice(-2).map(({ name }) => name)).toEqual(["Allocations", "Impôt retenu"])
  expect(mapWizardAnswers(answers)).toMatchObject({ status: "incomplete", stepId: "otherIncome" })
  expect(mapWizardAnswers({ ...answers, you: { unemployment: 20_000 } }).status).toBe("ready")
})

describe("the cards to choose from", () => {
  const ids = (fields: { id: string }[]) => fields.map(({ id }) => id).sort()

  it("have a place for every amount, once", () => {
    const income = OTHER_INCOME_GROUPS.flatMap(({ fields }) => fields).filter((field) => !DIVIDEND_FIELDS.includes(field))
    expect(INCOME_TOPICS.flatMap(({ fields }) => fields).sort()).toEqual(ids(income))
    expect(EXPENSE_TOPICS.flatMap(({ fields }) => fields).sort()).toEqual(ids([...EXPENSE_FIELDS, ...OTHER_EXPENSE_FIELDS]))
  })

  it("mean no for what was not chosen, and keep what was", () => {
    const answers = wizard({ children: 1, childcare: "Oui" })
    expect(declineTheRest(getPageOf("services", answers), answers)).toEqual({ serviceVouchers: "Non", pensionSaving: "Non" })
    expect(declineTheRest(getPageOf("otherIncome", answers), answers)).toEqual({ hasDividends: "Non" })
    const withTax = wizard({ you: { dividendTaxWithheld: 120 } })
    expect(declineTheRest(getPageOf("otherIncome", withTax), withTax)).toEqual({})
    expect(declineTheRest(getPageOf("housing", answers), answers)).toEqual({})
  })
})
