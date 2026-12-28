import { readFileSync, readdirSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { checkDigits, readTaxFormCodes } from "@/lib/fiscal/belgium/tax-form/read-codes"
import { toImportedAnswers } from "@/lib/fiscal/belgium/tax-form/to-answers"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { computeHouseholdTax } from "@/lib/fiscal/belgium/household/compute"
import { loadRuleBook } from "@/lib/fiscal/belgium/household/rule-book"
import { extractTaxForm, type ForeignRow, type PlacedText } from "@/lib/tax-form/extract"
import { withDefaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"
import { getNextStepId } from "@/lib/wizard/pages"
import { confirmImport, isToComplete, reviewLines } from "@/lib/wizard/import"
import { readAnswers } from "@/lib/wizard/read-answers"

/** Invented tax returns */
const line = (code: number, value: string) => `Rubrique : ${code}-${String(checkDigits(code)).padStart(2, "0")} ....... ${value}`
const form = (...lines: [number, string][]) =>
  ["Exercice d'imposition 2026 - Revenus de l'année 2025", ...lines.map(([code, value]) => line(code, value))].join("\n")
const read = (...lines: [number, string][]) => toImportedAnswers(readTaxFormCodes(form(...lines)))
/** Everything accepted as it was read */
const accept = (...lines: [number, string][]) => {
  const imported = read(...lines)
  return confirmImport(imported, 2026, reviewLines(imported, 2026))
}

describe("reading the codes", () => {
  it("knows the check digits of the official form", () => {
    expect([1250, 1286, 2250, 1002, 3384, 1267].map(checkDigits)).toEqual([11, 72, 78, 65, 11, 91])
  })

  it("reads amounts, numbers and boxes", () => {
    const { filingYear, values, unsure } = readTaxFormCodes(
      form([1002, "X"], [1030, "2"], [1250, "45.000,00"], [1286, "12 000,50"], [1287, "400,00"]),
    )
    expect(filingYear).toBe(2026)
    expect([...values]).toEqual([[1002, 1], [1030, 2], [1250, 45000], [1286, 12000.5], [1287, 400]])
    expect(unsure).toEqual([])
  })

  it("reads the two columns of a couple on one line", () => {
    const { values } = readTaxFormCodes("Total : 1250-11 45.000,00 2250-78 30.000,00\n1286-72 ...... 2286-42 5.000,00")
    expect([...values]).toEqual([[1250, 45000], [2250, 30000], [2286, 5000]])
  })

  it("reads codes without check digits", () => {
    expect([...readTaxFormCodes("1001 \n\n1 \n\n1250 \n\n45.000,00").values]).toEqual([[1001, 1], [1250, 45000]])
  })

  it("invents nothing in an empty form", () => {
    const { values } = readTaxFormCodes(
      "1001-66 □ divorcé\n1002-65 □ mariés\n1030-37 ....\n1250-11 .... 2250-78 ....\n1. Au 1.1.2026, 4.100 euros (p. ex. 1250-11), ainsi que",
    )
    expect([...values]).toEqual([])
  })

  it("does not use a code it is not sure of", () => {
    const wrongCheck = readTaxFormCodes("1250-12 45.000,00\n1286-72 12.000,00")
    expect(wrongCheck).toMatchObject({ unsure: [1250], values: new Map([[1286, 12000]]) })
    expect(readTaxFormCodes(form([1250, "45.000,00"], [1250, "4.500,00"]))).toMatchObject({ unsure: [1250], values: new Map() })
  })
})

describe("a recognised handicap", () => {
  it("is ticked for the person, the partner and the children", () => {
    const { answers: both } = accept([1002, "X"], [1028, "X"], [2028, "X"], [1030, "2"], [1031, "1"])
    expect(both.you.severeDisability).toBe(true)
    expect(both.partner.severeDisability).toBe(true)
    expect(both.childrenDisabled).toBe(1)
  })

  it("is only ticked for the one who has it", () => {
    const { answers: partner } = accept([1002, "X"], [2028, "X"])
    expect(partner.you.severeDisability).toBeFalsy()
    expect(partner.partner.severeDisability).toBe(true)
  })
})

describe("finding the values on the page", () => {
  const at = (text: string, x: number, y: number): PlacedText => ({ text, x, y, width: text.length * 4 })
  const dots = (x: number, y: number) => at("...........", x, y)
  const page = [
    at("Exercice d'imposition 2025 - Revenus de l'année 2024", 144, 800),
    at("RÉGION WALLONNE", 230, 780),
    at("1001-66", 73, 748), at("□", 112, 748), at("\u0017", 113, 749),
    at("1002-65", 73, 719), at("□", 112, 719), at("Au 1.1.2025, 3.980 euros (1)", 130, 719),
    at("Enfants :", 86, 700), at("1030-37", 492, 700), dots(530, 700), at("2", 540, 702),
    at("1286-72", 332, 604.3), dots(374, 604.3), at("2286-42", 447, 604.3), dots(488, 604.3), at("5.000,00", 495, 606.8),
    at("1287-71", 332, 596), dots(374, 596), at("400,00", 395, 598),
    at("de 66,81 % :", 90, 580), at("1233-28", 332, 580), dots(374, 580),
    // The slip of the employer has a code without check digits, so only the total below counts
    at("(250)", 335, 561), at("45.000,00", 382, 563), at("1250-11", 332, 550), dots(374, 550), at("45.000,00", 382, 552.7),
  ]

  it("matches each value with the code of its line and column", () => {
    expect(extractTaxForm([page])).toEqual({
      text: [
        "Exercice d'imposition 2025", "RÉGION WALLONNE",
        "2286-42 5.000,00", "1287-71 400,00", "1250-11 45.000,00", "1030-37 2", "1001-66 X",
      ].join("\n"),
      foreign: [],
    })
  })

  it("reads the table of income from abroad", () => {
    const table = [
      at("1. revenus perçus en France ou aux Pays-Bas qui ont été soumis à une législation sociale", 78, 311),
      at("FRANCE", 100, 292), at("Code :", 222, 292), at("1250", 258, 292), at("1.000,00", 388, 292),
      at("2. une réduction d'impôt pour revenus d'origine étrangère", 78, 249),
      at("Pays :", 78, 230), at("ALLEMAGNE", 100, 231), at("1250", 258, 231), at("26.500,00", 388, 231),
    ]
    expect(extractTaxForm([page, table])?.foreign).toEqual([
      { country: "FRANCE", code: 1250, amount: 1000, isExempt: false },
      { country: "ALLEMAGNE", code: 1250, amount: 26500, isExempt: true },
    ])
  })

  it("finds nothing in another document or a scan", () => {
    expect(extractTaxForm([[at("Facture 2025", 50, 700), at("45,00", 300, 700)]])).toBeNull()
    expect(extractTaxForm([[]])).toBeNull()
  })
})

describe("turning the codes into answers", () => {
  it("fills in a single employee and leaves the rest open", () => {
    const { answers, openSteps } = accept([1001, "X"], [1250, "45.000,00"], [1286, "12.000,00"], [1287, "400,00"])
    expect(answers).toMatchObject({
      taxYear: 2026,
      householdSituation: "Isole",
      status: "Salarie",
      annualGrossIncome: 45000,
      taxesAlreadyPaid: 12000,
      you: { socialContributionWithheld: 400 },
      importedYear: 2026,
      importedSteps: ["taxYear", "status", "situation", "revenu"],
    })
    expect(openSteps).toEqual([
      "region", "children", "otherIncome", "services", "pension", "expenses", "housing", "otherProperty",
    ])
    expect(readAnswers(answers)).toEqual(answers)
  })

  it("fills in a couple with children in childcare", () => {
    const { answers, openSteps } = accept(
      [1002, "X"], [1030, "2"], [1250, "45.000,00"], [2250, "30.000,00"], [2286, "5.000,00"], [1384, "1.500,00"], [2361, "990,00"],
    )
    expect(answers).toMatchObject({
      householdSituation: "CoupleDeuxRevenus",
      children: 2,
      childcare: "Oui",
      childcareCost: 1500,
      pensionSaving: "Oui",
      partner: { salary: 30000, taxWithheld: 5000, pensionSavings: 990 },
    })
    // The form does not give the number of days
    expect(openSteps).toContain("childcare")
    expect(openSteps).not.toContain("children")
  })

  it("asks the number of childcare days next to the cost", () => {
    const imported = read([1001, "X"], [1003, "X"], [1030, "1"], [1250, "45.000,00"], [1384, "1.500,00"])
    for (const year of [2026, 2027]) {
      const withDays = (current: number | undefined) =>
        reviewLines(imported, year).map((line) =>
          line.missing ? { ...line, current } : { ...line, isToConfirm: false },
        )
      const filled = confirmImport(imported, year, withDays(120))
      expect(filled.answers).toMatchObject({ childcareCost: 1500, childcareDays: 120 })
      expect(filled.openSteps).not.toContain("childcare")
      for (const nothing of [undefined, 0]) {
        const { answers, openSteps } = confirmImport(imported, year, withDays(nothing))
        expect(answers).toMatchObject({ childcareCost: 1500, childcareDays: 0 })
        expect(openSteps).toContain("childcare")
      }
    }
  })

  it("waits for the childcare days, until they are filled in or left for later", () => {
    const imported = read([1002, "X"], [1030, "1"], [1250, "45.000,00"], [1384, "1.500,00"])
    const lines = reviewLines(imported, 2026)
    expect(lines.filter(isToComplete).map((line) => line.label)).toEqual([expect.stringContaining("jours de garde")])
    expect(lines.map((line) => ({ ...line, current: line.current || 100 })).some(isToComplete)).toBe(false)
    const later = lines.map((line) => (line.missing ? { ...line, isLater: true } : line))
    expect(later.some(isToComplete)).toBe(false)
    expect(confirmImport(imported, 2026, later).openSteps).toContain("childcare")
  })

  it("still asks about dividends that the tax return does not mention", () => {
    const salary: [number, string] = [1250, "45.000,00"]
    const withBonus = accept(salary, [1242, "500,00"])
    expect(withBonus.answers.hasDividends).toBeNull()
    expect(withBonus.openSteps).toContain("otherIncome")
    const declared = accept(salary, [1437, "120,00"])
    expect(declared.answers).toMatchObject({ hasDividends: "Oui", you: { dividendTaxWithheld: 120 } })
    expect(declared.openSteps).not.toContain("otherIncome")
  })

  it("asks a parent whether another adult lives there", () => {
    const parent: [number, string][] = [[1001, "X"], [1030, "2"], [1250, "38.000,00"]]
    expect(accept(...parent).answers.householdSituation).toBeNull()
    expect(accept(...parent).openSteps).toContain("situation")
    expect(accept(...parent, [1101, "X"]).answers.householdSituation).toBe("Isole")
  })

  it("asks for the year of a home loan instead of guessing it", () => {
    const { answers, openSteps } = accept([1250, "45.000,00"], [3360, "2.000,00"])
    expect(answers).toMatchObject({ housingStatus: "ProprietaireAvecPret", propertyUse: "HabitationPropreUnique", mortgageYear: null })
    expect(openSteps).toContain("mortgage")
    expect(openSteps).not.toContain("housing")
  })

  it("takes salary taxed abroad out of the Belgian salary", () => {
    const foreign: ForeignRow[] = [
      { country: "NORVEGE", code: 1250, amount: 20000, isExempt: true },
      { country: "ALLEMAGNE", code: 1250, amount: 10000, isExempt: true },
    ]
    const of = (salary: string) => {
      const imported = toImportedAnswers(readTaxFormCodes(form([1250, salary], [1286, "0,00"])), foreign)
      return confirmImport(imported, 2026, reviewLines(imported, 2026))
    }
    expect(of("45.000,00").answers).toMatchObject({
      annualGrossIncome: 15000,
      you: { foreignSalaryNeighbour: 10000, foreignSalaryOther: 20000 },
    })
    expect(of("30.000,00")).toMatchObject({ answers: { annualGrossIncome: 0, status: "Salarie" } })
    expect(of("30.000,00").openSteps).not.toContain("revenu")
  })

  it("lists what it does not use or doubts", () => {
    expect(read([1250, "45.000,00"], [1335, "800,00"]).notUsed).toEqual([800])
    expect(read([1250, "45.000,00"], [1250, "4.500,00"])).toMatchObject({ unsure: 1, amounts: [] })
    expect(read([1287, "12.000,00"]).toCheck.map(({ stepId }) => stepId)).toEqual(["revenu"])
  })

  it("never sends a code to the browser", () => {
    const imported = read([1002, "X"], [1030, "2"], [1250, "45.000,00"], [2250, "30.000,00"], [3360, "2.000,00"], [1335, "800,00"])
    expect(JSON.stringify(imported)).not.toMatch(/1002|1030|[12]250|3360|1335/)
  })
})

describe("preparing a new return with an old one", () => {
  const old = read([1002, "X"], [1003, "X"], [1030, "1"], [1038, "1"], [1250, "45.000,00"], [1106, "750,00"], [1361, "990,00"])
  const lines = reviewLines(old, 2027)

  it("keeps the situation and asks the amounts of the year again", () => {
    expect(lines.map(({ current, previous }) => [current, previous])).toEqual([
      [45000, 45000], [990, 990], [750, undefined], [1, undefined], [1, 1],
    ])
    expect(lines.map(({ isToConfirm }) => isToConfirm ?? false)).toEqual([true, true, false, false, true])
    const { answers, openSteps } = confirmImport(old, 2027, lines)
    expect(answers).toMatchObject({
      taxYear: 2027, importedYear: 2026, householdSituation: "Couple", marriedThisYear: false, children: 1,
      annualGrossIncome: 0, pensionSaving: null, hasOtherProperty: "Oui", you: { otherCadastralIncome: 750 },
    })
    expect(openSteps).toEqual(expect.arrayContaining(["revenu", "pension", "children"]))
    expect(openSteps).not.toContain("otherProperty")
  })

  it("asks again what has changed", () => {
    expect(confirmImport(old, 2027, lines).openSteps).not.toContain("situation")
    const { answers, openSteps } = confirmImport(old, 2027, lines, ["situation"])
    expect(openSteps).toContain("situation")
    expect(answers.householdSituation).toBe("Couple")
  })

  it("uses a new amount when it is filled in", () => {
    const filled = lines.map((line) => (line.previous === 45000 ? { ...line, current: 47000, isToConfirm: false } : line))
    const { answers, openSteps } = confirmImport(old, 2027, filled)
    expect(answers.annualGrossIncome).toBe(47000)
    expect(openSteps).not.toContain("revenu")
  })

  it("uses an old amount only once it is confirmed", () => {
    const confirmed = lines.map((line) => ({ ...line, isToConfirm: false }))
    const { answers, openSteps } = confirmImport(old, 2027, confirmed)
    expect(answers).toMatchObject({ annualGrossIncome: 45000, pensionSaving: "Oui", pensionSavingAmount: 990 })
    expect(openSteps).not.toContain("revenu")
    expect(openSteps).not.toContain("pension")
  })
})

describe("adding a return to a simulation that was already started", () => {
  const all = ["taxYear", "region", "municipality", "status", "situation", "revenu", "children", "services", "expenses"]
  const started = {
    answers: withDefaultAnswers({
      taxYear: 2026, region: "Wallonie", municipality: "63035", status: "Salarie", householdSituation: "Isole",
      annualGrossIncome: 20000, taxesAlreadyPaid: 3000, serviceVouchers: "Non", you: { severeDisability: true },
    }),
    answeredSteps: all,
    isSaved: false,
  }

  it("replaces what the document says and keeps the rest", () => {
    const document = read([1001, "X"], [1250, "45.000,00"], [1361, "990,00"])
    const lines = reviewLines(document, 2026, started)
    expect(lines.map(({ current, existing }) => [current, existing])).toEqual([[45000, 20000], [990, undefined]])
    const { answers, openSteps } = confirmImport(document, 2026, lines, [], started)
    expect(answers).toMatchObject({
      municipality: "63035", annualGrossIncome: 45000, taxesAlreadyPaid: 3000, pensionSavingAmount: 990,
      serviceVouchers: "Non", you: { severeDisability: true },
    })
    expect(all.filter((step) => openSteps.includes(step))).toEqual([])
    expect(openSteps).toContain("housing")
  })

  it("asks the new questions that the document brings", () => {
    const document = read([1002, "X"], [1250, "45.000,00"], [2400, "30.000,00"])
    const { openSteps } = confirmImport(document, 2026, reviewLines(document, 2026, started), [], started)
    expect(openSteps).toContain("activity")
    expect(confirmImport(document, 2026, reviewLines(document, 2026, started), ["region"], started).openSteps).toContain("region")
  })

  it("never replaces an amount with the one of an earlier year", () => {
    const next = { ...started, answers: { ...started.answers, taxYear: 2027 as const } }
    const document = read([1002, "X"], [1250, "45.000,00"], [1286, "9.000,00"], [1361, "990,00"])
    const lines = reviewLines(document, 2027, next)
    expect(lines.map(({ current, previous }) => [current, previous])).toEqual([[20000, 45000], [3000, 9000], [990, 990]])
    expect(lines.map(({ isToConfirm }) => isToConfirm)).toEqual([false, false, true])
    const { answers, openSteps } = confirmImport(document, 2027, lines, [], next)
    expect(answers).toMatchObject({ annualGrossIncome: 20000, taxesAlreadyPaid: 3000, pensionSavingAmount: 0, householdSituation: "Isole" })
    expect(openSteps).toContain("pension")
  })
})

it("goes to the next page that still has an open question", () => {
  const next = (stepId: string, answers: WizardAnswers) => getNextStepId(stepId, answers, false)
  const answers = withDefaultAnswers({ region: "Wallonie", importedSteps: ["taxYear", "region", "status", "situation"] })
  expect(next("municipality", answers)).toBe("children")
  expect(next("children", answers)).toBe("revenu")
  expect(next("revenu", answers)).toBe("otherIncome")
  expect(next("otherProperty", answers)).toBeNull()
  // Opened to change it: the salary can depend on the household, so nothing is skipped any more
  const filled = { ...answers, importedSteps: [...answers.importedSteps, "municipality", "children", "revenu", "otherIncome"] }
  expect(next("situation", filled)).toBe("children")
  expect(next("revenu", filled)).toBe("otherIncome")
  // A page with several questions stays open until each of them has an answer
  expect(next("otherIncome", { ...filled, importedSteps: [...filled.importedSteps, "services", "pension"] })).toBe("services")
})

describe("from a tax return to the refund of the official calculator", () => {
  it.each<[string, number, [number, string][]]>([
    ["single", 152.01, [[1001, "1"], [1250, "45.000,00"], [1286, "12.000,00"], [1287, "400,00"]]],
    ["single parent", 2040.68, [[1001, "1"], [1101, "1"], [1030, "2"], [1250, "38.000,00"], [1286, "8.000,00"], [1287, "300,00"]]],
    ["couple", 315.62, [
      [1002, "1"], [1250, "45.000,00"], [1286, "12.000,00"], [1287, "400,00"],
      [2250, "30.000,00"], [2286, "5.000,00"], [2287, "200,00"],
    ]],
  ])("%s", (_, refund, lines) => {
    const { answers } = accept(...lines)
    const mapping = mapWizardAnswers(withDefaultAnswers({ ...answers, region: "Wallonie", municipality: "92094" }))
    if (mapping.status !== "ready") throw new Error(mapping.message)
    const { input } = mapping.request
    const { balance } = computeHouseholdTax({ ...input, municipalRate: 0.08 }, loadRuleBook(input.filingYear))
    expect(Math.abs(Math.abs(balance) - refund)).toBeLessThan(0.02)
  })
})

it("keeps the codes out of the browser", () => {
  const files = ["app", "components", "lib"].flatMap((folder) =>
    readdirSync(folder, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file))
      .map((file) => `${folder}/${file}`),
  )
  const importing = files.filter((file) => /belgium\/tax-form/.test(readFileSync(file, "utf8")) && !file.startsWith("app/api/"))
  expect(importing).toEqual([])
})

describe("self-employed work on the form", () => {
  it("fills in the activity and asks for the payments per quarter", () => {
    const imported = read(
      [1001, "X"],
      [1600, "40.000,00"],
      [1632, "8.000,00"],
      [1606, "12.000,00"],
      [1570, "3.000,00"],
    )
    expect(imported.choices.status).toBe("Independant")
    expect(imported.toCheck.filter(({ stepId }) => stepId === "activity")).toHaveLength(2)
    const { answers, openSteps } = confirmImport(imported, 2026, reviewLines(imported, 2026))
    expect(answers.you).toMatchObject({ businessProfit: 40_000, businessContributions: 8_000, businessExpenses: 12_000 })
    expect(openSteps).toContain("activity")
  })
  it("adds up the parts of the result, and sees a director with a secondary activity", () => {
    const { answers } = accept([1001, "X"], [1600, "20.000,00"], [1604, "2.000,00"], [1610, "1.000,00"])
    expect(answers.you.businessProfit).toBe(23_000)
    expect(accept([1001, "X"], [1400, "9.000,00"], [1411, "9.000,00"]).answers.you.secondaryActivity).toBe(1)
  })
  it("reads the social status of a director, or asks for it", () => {
    const employed = accept([1001, "X"], [1400, "60.000,00"], [1409, "300,00"])
    expect(employed.answers.you).toMatchObject({ directorEmployee: 1, directorContributionWithheld: 300 })
    const asked = accept([1001, "X"], [1400, "60.000,00"])
    expect(asked.answers.you.directorEmployee).toBeUndefined()
    expect(asked.openSteps).toContain("activity")
  })
  it("keeps the salary next to a secondary activity", () => {
    const { answers } = accept([1001, "X"], [1250, "30.000,00"], [1290, "X"], [1650, "5.000,00"], [1668, "5.000,00"])
    expect(answers).toMatchObject({ status: "Salarie", alsoSelfEmployed: true })
    expect(answers.you).toMatchObject({ professionIncome: 5_000, secondaryActivity: 1, publicServant: 1 })
  })
})
