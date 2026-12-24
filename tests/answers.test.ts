import { beforeEach, describe, expect, it, vi } from "vitest"
import { getChecklist, getNeededDocuments } from "@/lib/dashboard-items"
import { buildResumeUrl } from "@/lib/resume-url"
import { defaultAnswers, withDefaultAnswers } from "@/lib/wizard/answers"
import { readAnswers } from "@/lib/wizard/read-answers"

describe("answers received by the server", () => {
  it("accepts the answers of the wizard", () => {
    expect(readAnswers(defaultAnswers)).toEqual(defaultAnswers)
    const answers = withDefaultAnswers({
      region: "Wallonie",
      municipality: "92094",
      mortgageInsuranceLinkedToLoan: true,
      you: { flexiJob: 12.34, severeDisability: true },
    })
    expect(readAnswers(JSON.parse(JSON.stringify(answers)))).toEqual(answers)
  })
  it.each([
    ["text", "abc"],
    ["a list", []],
    ["a negative amount", { donations: -1 }],
    ["text as an amount", { annualGrossIncome: "45000" }],
    ["an unknown choice", { region: "Luxembourg" }],
    ["a wrong municipality", { municipality: "1; drop table" }],
    ["a wrong amount of a person", { you: { flexiJob: "1" } }],
    ["an empty amount that must be a number", { children: null }],
  ])("refuses %s", (_, value) => expect(readAnswers(value)).toBeNull())
  it("leaves out unknown keys", () => {
    const read = readAnswers({ user_id: "x", you: { admin: 1, flexiJob: 5 } })
    expect(read).not.toHaveProperty("user_id")
    expect(read?.you).toEqual({ flexiJob: 5 })
  })
})

describe("draft in the browser", () => {
  const storage = new Map<string, string>()
  beforeEach(() => {
    storage.clear()
    vi.resetModules()
    vi.stubGlobal("window", {})
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    })
  })
  /** Same as reloading the page */
  const load = async () => {
    vi.resetModules()
    return (await import("@/lib/wizard-store")).wizardStore
  }
  const salary = (store: Awaited<ReturnType<typeof load>>) => store.getSnapshot().answers.annualGrossIncome

  it("goes with a visitor who opens an account", async () => {
    const store = await load()
    store.setUser(null)
    store.setAnswer("annualGrossIncome", 45_000)
    store.setUser("a")
    expect(salary(store)).toBe(45_000)
    const reloaded = await load()
    reloaded.setUser("a")
    expect(salary(reloaded)).toBe(45_000)
  })
  it("is erased at logout and never reaches another account", async () => {
    const store = await load()
    store.setUser("a")
    store.setAnswer("annualGrossIncome", 45_000)
    const other = await load()
    other.setUser("b")
    expect(salary(other)).toBe(0)

    other.setAnswer("annualGrossIncome", 30_000)
    other.setUser(null)
    expect(salary(other)).toBe(0)
    expect(JSON.stringify([...storage.values()])).not.toContain("30000")
  })
  it("from before accounts were recorded is only kept when it was never saved", async () => {
    storage.set("magifin_wizard_v1", JSON.stringify({ answers: { annualGrossIncome: 1 }, editingSimulationId: "s" }))
    const saved = await load()
    saved.setUser("b")
    expect(salary(saved)).toBe(0)
  })
})

describe("dashboard", () => {
  it("only lists documents that follow from the answers", () => {
    const answers = withDefaultAnswers({
      status: "Salarie",
      householdSituation: "Isole",
      annualGrossIncome: 45_000,
      pensionSaving: "Oui",
    })
    expect(getNeededDocuments(answers).map((d) => [d.id, d.filledIn])).toEqual([
      ["salary", false],
      ["pensionSavings", false],
    ])
    expect(getChecklist(answers).items.filter((i) => i.done)).toHaveLength(1)
  })
})

it("the address of the wizard never holds answers", () => {
  expect(buildResumeUrl("revenu", "id-1")).toBe("/wizard?step=revenu&simulationId=id-1")
})
