import { describe, expect, it } from "vitest"
import postalCodes from "@/lib/fiscal/belgium/data/postal-codes-wallonia.json"
import wallonia from "@/lib/fiscal/belgium/data/municipalities-wallonia.json"
import { findMunicipality, searchMunicipalities } from "@/lib/postal-places"
import type { PlacedText } from "@/lib/tax-form/extract"
import { findMunicipalities } from "@/lib/tax-form/find-municipalities"
import { withDefaultAnswers } from "@/lib/wizard/answers"
import { confirmImport, type ImportedAnswers } from "@/lib/wizard/import"
import { readAnswers } from "@/lib/wizard/read-answers"

const all = wallonia.municipalities.map(({ ins, name }) => ({ ins_code: ins, name }))
const search = (text: string) => searchMunicipalities(all, text).map(({ municipality, detail }) => [municipality.name, detail])
const HERVE = "63035"
const LIEGE = "62063"

describe("the list of postal codes", () => {
  it("covers every municipality, except Bertogne that is now part of Bastogne", () => {
    const known = all.map((m) => m.ins_code)
    expect(Object.keys(postalCodes.places).filter((ins) => !known.includes(ins))).toEqual([])
    expect(known.filter((ins) => !(ins in postalCodes.places))).toEqual(["82005"])
  })

  it("only has postal codes of Wallonia", () => {
    const codes = Object.values(postalCodes.places).flatMap((places) => Object.keys(places)).map(Number)
    expect(codes.filter((code) => !((code >= 1300 && code < 1500) || (code >= 4000 && code < 8000)))).toEqual([])
  })
})

describe("searching where someone lives", () => {
  it("finds a postal code", () => {
    expect(search("4650")).toEqual([["Herve", "4650 · Chaineux, Grand-Rechain, Julémont"]])
    expect(search("4651")).toEqual([["Herve", "4651 · Battice"]])
    expect(search("4650 herve")).toEqual([["Herve", "4650"]])
    expect(search("46").length).toBeGreaterThan(3)
    expect(search("1000")).toEqual([])
  })

  it("finds a village, without accents or hyphens", () => {
    expect(search("julemont")).toEqual([["Herve", "4650 · Julémont"]])
    expect(search("Bertogne")).toEqual([["Bastogne", "6687 · Bertogne"]])
    expect(search("st remy").map(([name]) => name)).toContain("Blegny")
    expect(search("jupille sur meuse")).toEqual([["Liège", "4020 · Jupille-sur-Meuse"]])
  })

  it("puts the municipality itself first, and shows them all at the start", () => {
    expect(search("liege")[0]).toEqual(["Liège", null])
    expect(search("chatelet")[0]).toEqual(["Châtelet", null])
    expect(search("")).toHaveLength(261)
  })
})

describe("the address in a tax return", () => {
  const at = (text: string, x: number, y: number): PlacedText => ({ text, x, y, width: text.length * 5 })

  it("needs a code and a name that belong together", () => {
    expect(findMunicipality("4650", "HERVE")).toBe(HERVE)
    expect(findMunicipality("4650", "Liège")).toBeNull()
    expect(findMunicipality("4650", "Hervelaan")).toBeNull()
  })

  it("reads one or several pieces of text, and nothing else", () => {
    expect(findMunicipalities([[at("4650", 50, 700), at("HERVE", 80, 701), at("Code 1250-11 45.000,00", 50, 600)]])).toEqual([HERVE])
    expect(findMunicipalities([[at("Rue de Test 4", 50, 715), at("B-4650 Herve", 50, 700), at("4000 Liège", 300, 700)]])).toEqual([HERVE, LIEGE])
    expect(findMunicipalities([[at("Exercice d'imposition 2026 Revenus", 50, 700)]])).toEqual([])
  })

  const imported: ImportedAnswers = {
    filingYear: 2026, choices: { region: "Wallonie" }, facts: [{ label: "Région", value: "Wallonie", stepId: "region" }],
    amounts: [], toCheck: [], notUsed: [], unsure: 0, municipalities: [HERVE],
  }

  it("is only a suggestion", () => {
    const { answers, openSteps } = confirmImport(imported, 2026, [])
    expect(answers.municipality).toBeNull()
    expect(answers.documentMunicipalities).toEqual([HERVE])
    expect(openSteps).toContain("municipality")
    expect(readAnswers(answers)).toEqual(answers)
  })

  it("is settled once the person confirmed it with the rest of the document", () => {
    const { answers, openSteps } = confirmImport(imported, 2026, [], [], null, HERVE)
    expect(answers).toMatchObject({ municipality: HERVE, documentMunicipalities: [] })
    expect(openSteps).not.toContain("municipality")
  })

  it("is asked again, without the suggestion, when the person says it is wrong", () => {
    const { answers, openSteps } = confirmImport(imported, 2026, [], ["municipality"], null, HERVE)
    expect(answers).toMatchObject({ municipality: null, documentMunicipalities: [] })
    expect(openSteps).toContain("municipality")
  })

  it("does not question a municipality that was already chosen", () => {
    const answers = withDefaultAnswers({ taxYear: 2026, region: "Wallonie", municipality: LIEGE })
    const started = { answers, answeredSteps: ["municipality"], isSaved: false }
    expect(confirmImport(imported, 2026, [], [], started).answers).toMatchObject({ municipality: LIEGE, documentMunicipalities: [] })
  })
})
