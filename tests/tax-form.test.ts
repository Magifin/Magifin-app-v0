import { readFileSync, readdirSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { checkDigits, readTaxFormCodes } from "@/lib/fiscal/belgium/tax-form/read-codes"
import { toWizardAnswers } from "@/lib/fiscal/belgium/tax-form/to-answers"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { computeHouseholdTax } from "@/lib/fiscal/belgium/household/compute"
import { loadRuleBook } from "@/lib/fiscal/belgium/household/rule-book"
import { withDefaultAnswers } from "@/lib/wizard/answers"

/** Invented tax returns */
const line = (code: number, value: string) => `Rubrique : ${code}-${String(checkDigits(code)).padStart(2, "0")} ....... ${value}`
const form = (...lines: [number, string][]) =>
  ["Exercice d'imposition 2026 - Revenus de l'année 2025", ...lines.map(([code, value]) => line(code, value))].join("\n")
const read = (...lines: [number, string][]) => toWizardAnswers(readTaxFormCodes(form(...lines)))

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

describe("turning the codes into answers", () => {
  it("fills in a single employee", () => {
    const { answers, found, toCheck, notUsed } = read([1001, "X"], [1250, "45.000,00"], [1286, "12.000,00"], [1287, "400,00"])
    expect(answers).toMatchObject({
      taxYear: 2026,
      householdSituation: "Isole",
      status: "Salarie",
      annualGrossIncome: 45000,
      taxesAlreadyPaid: 12000,
    })
    expect(found.map(({ value, person }) => [value, person])).toEqual([[45000, "you"], [12000, "you"], [400, "you"]])
    expect(toCheck).toEqual([])
    expect(notUsed).toEqual([])
    // Not in the document, so still to be asked
    for (const key of ["children", "childcare", "housingStatus", "pensionSaving"]) expect(answers).not.toHaveProperty(key)
  })

  it("fills in a couple with children in childcare", () => {
    const { answers, toCheck } = read(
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
    expect(toCheck.map(({ stepId }) => stepId)).toEqual(["childcare"])
  })

  it("asks for the year of a home loan instead of guessing it", () => {
    const { answers, toCheck, notUsed } = read([1250, "45.000,00"], [3360, "2.000,00"])
    expect(answers).toMatchObject({ housingStatus: "ProprietaireAvecPret", propertyUse: "HabitationPropreUnique" })
    expect(answers).not.toHaveProperty("mortgageYear")
    expect(toCheck.map(({ stepId }) => stepId)).toEqual(["mortgage"])
    expect(notUsed).toEqual([3360])
  })

  it("lists what it does not use", () => {
    expect(read([1250, "45.000,00"], [1335, "800,00"]).notUsed).toEqual([1335])
  })
})

describe("from a tax return to the refund of the official calculator", () => {
  it.each<[string, number, [number, string][]]>([
    ["single", 152.01, [[1001, "1"], [1250, "45.000,00"], [1286, "12.000,00"], [1287, "400,00"]]],
    ["single parent", 2040.68, [[1001, "1"], [1030, "2"], [1250, "38.000,00"], [1286, "8.000,00"], [1287, "300,00"]]],
    ["couple", 315.62, [
      [1002, "1"], [1250, "45.000,00"], [1286, "12.000,00"], [1287, "400,00"],
      [2250, "30.000,00"], [2286, "5.000,00"], [2287, "200,00"],
    ]],
  ])("%s", (_, refund, lines) => {
    const { answers } = read(...lines)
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
