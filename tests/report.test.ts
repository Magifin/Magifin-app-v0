import { readFileSync, readdirSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { getAdvantageGroups } from "@/lib/advantage-groups"
import { paymentYearFor } from "@/lib/fiscal/belgium/household/calculate"
import { computeHouseholdTax } from "@/lib/fiscal/belgium/household/compute"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { buildTaxResult } from "@/lib/fiscal/belgium/household/result"
import { loadRuleBook } from "@/lib/fiscal/belgium/household/rule-book"
import { buildTaxAnswer } from "@/lib/fiscal/belgium/report"
import type { AccessLevel, FilingGuide } from "@/lib/fiscal/belgium/report-types"
import { officialFormUrl } from "@/lib/official-form"
import { getIncompleteItems } from "@/lib/optimisations"
import { buildFilingGuide } from "@/lib/fiscal/belgium/tax-form/guide"
import { readTaxFormCodes } from "@/lib/fiscal/belgium/tax-form/read-codes"
import { toImportedAnswers } from "@/lib/fiscal/belgium/tax-form/to-answers"
import { pensionAt, suggestedPension } from "@/lib/pension-rule"
import { withDefaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"
import { confirmImport, reviewLines } from "@/lib/wizard/import"

const RATE = 0.08
const today = new Date("2026-12-26")

const wizard = (changes: Partial<WizardAnswers> = {}) =>
  withDefaultAnswers({
    taxYear: 2026,
    region: "Wallonie",
    municipality: "92094",
    status: "Salarie",
    uncoveredCases: [],
    householdSituation: "Isole",
    annualGrossIncome: 45_000,
    taxesAlreadyPaid: 12_000,
    ...changes,
  })

function inputOf(answers: WizardAnswers) {
  const mapping = mapWizardAnswers(answers)
  if (mapping.status !== "ready") throw new Error(mapping.message)
  return { ...mapping.request.input, municipalRate: RATE }
}

function answerFor(level: AccessLevel, changes: Partial<WizardAnswers> = {}) {
  const answers = wizard(changes)
  const input = inputOf(answers)
  const rule = loadRuleBook(input.filingYear)
  const { rulesYear, ...payment } = paymentYearFor(input.filingYear, today)
  return buildTaxAnswer({
    answers,
    input,
    rule,
    result: buildTaxResult(input, rule),
    paymentYear: { ...payment, rule: loadRuleBook(rulesYear) },
    level,
    isApproximate: false,
  })
}

const family: Partial<WizardAnswers> = { children: 2, housingStatus: "ProprietaireSansPret", hasDividends: "Oui" }

describe("what each access level receives", () => {
  it("a visitor gets the outcome, the totals and pension savings, never the other advantages or the lines", () => {
    const { result, report } = answerFor("visitor", family)
    expect(result.refundOrBalance).not.toBe(0)
    expect(result.savings).toEqual([])
    expect(report.opportunities.map((o) => o.id)).toEqual(["pension"])
    expect(report.hiddenCount).toBe(2)
    expect(report.guide).toEqual({ status: "locked", lineCount: expect.any(Number) })
    expect(report.summary.now.count).toBe(4)
    expect(report.summary.later.count).toBe(2)
    expect(JSON.stringify({ result, report })).not.toMatch(/Dons|garderie|dividendes|long terme|flexi|1250/i)
  })

  it("a free account gets the titles, one full example, pension savings and where the partner can help", () => {
    const { opportunities, hiddenCount, guide } = answerFor("free", family).report
    expect(opportunities.map((o) => o.id)).toEqual([
      "donations", "childcare", "dividends", "roof", "pension", "long_term",
    ])
    expect(hiddenCount).toBe(1)
    expect(opportunities.filter((o) => o.details).map((o) => o.id)).toEqual(["donations", "pension"])
    expect(opportunities.filter((o) => o.isPartner).map((o) => o.id)).toEqual(["pension", "long_term"])
    expect(JSON.stringify(opportunities)).not.toMatch(/Une assurance-vie|flexi/i)
    expect(guide.status).toBe("locked")
  })

  it("a paying customer gets everything", () => {
    const { opportunities, hiddenCount, guide } = answerFor("paid", family).report
    expect(hiddenCount).toBe(0)
    expect(opportunities.every((o) => o.details)).toBe(true)
    expect(guide.status).toBe("ready")
  })

  it("counts the same advantages for a free and a paid account", () => {
    const [free, paid] = (["free", "paid"] as const).map((level) =>
      getAdvantageGroups(answerFor(level, family).report, [], 2026),
    )
    // A free account sees fewer names, never another count or amount
    const { titles, ...laterForFree } = free.later
    expect(paid.later).toMatchObject(laterForFree)
    expect(paid.later.titles).toEqual(expect.arrayContaining(titles))
    expect([free.counted, free.now]).toEqual([paid.counted, paid.now])
    const { opportunities } = answerFor("paid", family).report
    expect(paid.now.count + paid.later.count).toBe(opportunities.length)
  })

  it("shows what pension savings really change, with the same amounts for everyone", () => {
    const { pensionExample } = answerFor("visitor", family).report
    expect(pensionExample).toMatchObject({ people: 1, filingYear: 2027 })
    expect(pensionExample).toEqual(answerFor("paid", family).report.pensionExample)
    const input = inputOf(wizard(family))
    const rule = loadRuleBook(paymentYearFor(2026, today).rulesYear)
    const taxWith = (pensionSavings: number) =>
      computeHouseholdTax({ ...input, filingYear: 2027, people: [{ ...input.people[0], pensionSavings }] }, rule).totalTax
    for (const { perPerson, paid, gain } of pensionExample!.options) {
      expect(paid).toBe(perPerson)
      expect(taxWith(0) - taxWith(perPerson)).toBeCloseTo(gain, 6)
    }
    expect(pensionExample!.options.at(-1)!.perPerson).toBe(rule("pension_high_max"))
  })

  it("starts from zero every year, also for someone whose older declaration was at the maximum", () => {
    const fresh = answerFor("visitor", family).report
    const saver = answerFor("visitor", { ...family, pensionSaving: "Oui", pensionSavingAmount: 1050 }).report
    const before = { paidIn: 2025, perPerson: 1050, isMax: true }
    expect(saver.pensionExample).toMatchObject({ isTopUp: false, before, incomeYear: 2025 })
    expect(fresh.pensionExample!.before).toBeNull()
    expect(saver.pensionExample!.options).toEqual(fresh.pensionExample!.options)
    expect(saver.summary.later.max).toBeCloseTo(fresh.summary.later.max, 6)
  })

  it("compares what was paid with the maximum of its own year", () => {
    const paid = (taxYear: 2025 | 2026) =>
      answerFor("visitor", { taxYear, pensionSaving: "Oui", pensionSavingAmount: 1020 }).report.pensionExample!
    expect(paid(2025).before).toEqual({ paidIn: 2024, perPerson: 1020, isMax: true })
    expect(paid(2026).before).toEqual({ paidIn: 2025, perPerson: 1020, isMax: false })
    expect(paid(2025).options.at(-1)!.perPerson).toBe(1350)
    // The limits of the year of the payments, not of the declaration
    expect(paid(2025).limits).toEqual({ low: 1050, lowRate: 0.3, high: 1350, highRate: 0.25 })
  })

  it("gives the exact gain for any amount, also when the tax runs out", () => {
    // So little tax that a part of the amount brings nothing more
    const low = { annualGrossIncome: 17_500, taxesAlreadyPaid: 0 }
    const rule = loadRuleBook(2027)
    const input = inputOf(wizard(low))
    const taxWith = (pensionSavings: number) =>
      computeHouseholdTax({ ...input, filingYear: 2027, people: [{ ...input.people[0], pensionSavings }] }, rule).totalTax
    const { pensionExample } = answerFor("visitor", low).report
    expect(pensionExample!.options.length).toBeGreaterThan(2)
    // It would be bad advice to propose the maximum here
    expect(suggestedPension(pensionExample!)).toBeLessThan(700)
    for (const amount of [100, 228, 437, 600, 911, 1050, 1051, 1200, 1350]) {
      expect(pensionAt(pensionExample!, amount).gain).toBeCloseTo(taxWith(0) - taxWith(amount), 0)
    }
  })

  it("only counts what is missing in the year of the payments, and never proposes a few euros", () => {
    const saving = (pensionSavingAmount: number) =>
      answerFor("visitor", { taxYear: 2027, pensionSaving: "Oui", pensionSavingAmount }).report.pensionExample
    const { isTopUp, before, options } = saving(600)!
    expect([isTopUp, before]).toEqual([true, null])
    expect(options.map((o) => o.paid)).toEqual(options.map((o) => o.perPerson - 600))
    expect(options[0].perPerson).toBe(610)
    expect(saving(1020)).toBeNull()
    expect(answerFor("visitor", { status: "Retraite" }).report.pensionExample).toBeNull()
  })

  it("everyone sees the same refund and the same totals", () => {
    const [visitor, free, paid] = (["visitor", "free", "paid"] as const).map((level) => answerFor(level, family))
    expect(visitor.result.refundOrBalance).toBe(paid.result.refundOrBalance)
    expect(visitor.report.summary).toEqual(paid.report.summary)
    expect(free.report.summary).toEqual(paid.report.summary)
  })
})

describe("the amounts of the advantages", () => {
  it("the promised maximum is what the result really changes by", () => {
    const { report, result } = answerFor("visitor", { hasDividends: "Oui" })
    const rule = loadRuleBook(2026)
    const withheld = rule("dividend_exempt_max") * rule("dividend_withholding_rate")
    const after = answerFor("visitor", { you: { dividendTaxWithheld: withheld } })
    expect(after.result.refundOrBalance - result.refundOrBalance).toBeCloseTo(report.summary.now.max, 6)
    expect(after.report.summary.now.max).toBe(0)
  })

  it.each([
    [null, false],
    ["Non", false],
    ["Oui", true],
  ] as const)("only mentions dividends to someone who received them: %s", (hasDividends, expected) => {
    const { report } = answerFor("paid", { hasDividends })
    expect(report.opportunities.some((o) => o.id === "dividends")).toBe(expected)
    expect(report.summary.now.max > 0).toBe(expected)
    // Without the amount, the result says what is missing
    const isMissing = (changes: Partial<WizardAnswers>) =>
      getIncompleteItems(wizard({ hasDividends, ...changes })).some((item) => item.id === "dividends")
    expect(isMissing({})).toBe(expected)
    expect(isMissing({ you: { dividendTaxWithheld: 120 } })).toBe(false)
    // Nothing was withheld abroad, so there is nothing to promise
    const abroad = { hasDividends, you: { foreignDividends: 500 } }
    expect(isMissing(abroad)).toBe(false)
    expect(answerFor("paid", abroad).report.opportunities.some((o) => o.id === "dividends")).toBe(false)
  })

  it("only promises pension savings below the ceiling", () => {
    const ids = (changes: Partial<WizardAnswers>) => answerFor("paid", changes).report.opportunities.map((o) => o.id)
    expect(ids({ pensionSaving: "Oui", pensionSavingAmount: 500 })).toContain("pension")
    expect(ids({ taxYear: 2027, pensionSaving: "Oui", pensionSavingAmount: 5_000 })).not.toContain("pension")
  })

  it("promises nothing to someone who pays no tax", () => {
    const { summary } = answerFor("visitor", { annualGrossIncome: 5_000, taxesAlreadyPaid: 0 }).report
    expect(summary.later.max).toBe(0)
  })

  it("separates what a document gave from what was typed in", () => {
    const typed = answerFor("free", { children: 2 }).report.summary
    const read = answerFor("free", { children: 2, documentSteps: ["children"] }).report.summary
    expect(typed.fromDocuments).toBe(0)
    expect(typed.fromAnswers).toBeGreaterThan(0)
    expect(read.fromDocuments).toBeCloseTo(typed.fromAnswers, 6)
    expect(read.fromAnswers).toBeCloseTo(0, 6)
  })
})

describe("until when a payment counts", () => {
  it.each([
    [2026, "2026-12-26", { payBefore: 2026, filingYear: 2027, rulesYear: 2027 }],
    [2027, "2026-12-26", { payBefore: 2026, filingYear: 2027, rulesYear: 2027 }],
    // The rules of the next year are not known yet: the latest ones are used
    [2027, "2027-04-10", { payBefore: 2027, filingYear: 2028, rulesYear: 2027 }],
  ])("declaration %i, seen on %s", (filingYear, date, expected) => {
    expect(paymentYearFor(filingYear, new Date(date))).toEqual(expected)
  })
})

/** The lines as they would be printed on a tax return */
const printGuide = (guide: FilingGuide) =>
  [
    "Exercice d'imposition 2026 - Revenus de l'année 2025",
    ...guide.sections.flatMap(({ lines }) =>
      lines.flatMap(({ leftCode, rightCode, you, partner }) => [
        ...(you === null ? [] : [`${leftCode} ${you}`]),
        ...(partner === null ? [] : [`${rightCode} ${partner}`]),
      ]),
    ),
  ].join("\n")

describe("the filing guide", () => {
  const guideOf = (answers: WizardAnswers) => {
    const input = inputOf(answers)
    return buildFilingGuide(answers, input, loadRuleBook(input.filingYear), false)
  }
  const taxOf = (answers: WizardAnswers) => computeHouseholdTax(inputOf(answers))

  const cases: [string, Partial<WizardAnswers>][] = [
    ["employee", { you: { socialContributionWithheld: 400 } }],
    ["parent", { children: 2, childcare: "Oui", childcareCost: 1_200, childcareDays: 100 }],
    [
      "employee with savings and gifts",
      { pensionSaving: "Oui", pensionSavingAmount: 900, donations: 250, you: { dividendTaxWithheld: 120 } },
    ],
    ["employee with a foreign broker", { you: { dividendTaxWithheld: 60, foreignDividends: 1_500 } }],
    ["employee with real expenses", { you: { actualWorkExpenses: 9_000 } }],
    [
      "married couple",
      {
        householdSituation: "CoupleDeuxRevenus",
        you: { socialContributionWithheld: 400 },
        partner: { salary: 30_000, taxWithheld: 5_000, socialContributionWithheld: 200 },
      },
    ],
    ["shop owner", { status: "Independant", annualGrossIncome: 0, taxesAlreadyPaid: 0, you: { businessProfit: 40_000, businessContributions: 8_000, businessExpenses: 9_000 } }],
    ["own company", { status: "Independant", annualGrossIncome: 0, taxesAlreadyPaid: 0, you: { directorPay: 60_000, directorContributions: 12_000, directorTaxWithheld: 14_000 } }],
  ]

  it.each(cases)("%s: a declaration filled in with it gives the same tax", (_, changes) => {
    const answers = wizard(changes)
    const { values, unsure, ...rest } = readTaxFormCodes(printGuide(guideOf(answers)!))
    expect(unsure).toEqual([])
    const imported = toImportedAnswers({ values, unsure, ...rest })
    const again = withDefaultAnswers({
      ...confirmImport(imported, 2026, reviewLines(imported, 2026)).answers,
      region: "Wallonie",
      municipality: "92094",
      // Not on the form, so the import asks for it
      childcareDays: answers.childcareDays,
      uncoveredCases: [],
    })
    expect(taxOf(again).balance).toBeCloseTo(taxOf(answers).balance, 1)
  })

  it("opens the official document at the right page", () => {
    const { manual, sections } = guideOf(wizard({ status: "Independant", you: { businessProfit: 40_000 } }))!
    const folder = "https://fin.belgium.be/sites/default/files/media/documents"
    const urlOf = ({ part, page }: { part?: number; page?: number }) => officialFormUrl(2026, part!, page!)
    expect(urlOf(manual.at(-1)!)).toBe(`${folder}/doc-preparatoire-partie-1-rw-2026.pdf#page=12`)
    // The first page of part 2 is printed as page 15
    expect(urlOf(manual.find(({ part }) => part === 2)!)).toBe(`${folder}/doc-preparatoire-partie-2-2026.pdf#page=1`)
    for (const { text, part, page } of manual) {
      if (part) expect(text).toMatch(new RegExp(`partie ${part}, pages? ${page}\\b`))
    }
    expect(sections.every((section) => urlOf(section))).toBe(true)
    expect(officialFormUrl(2027, 1, 12)).toBeNull()
  })

  it("does not exist for a form that was not checked", () => {
    expect(guideOf(wizard({ taxYear: 2027 }))).toBeNull()
    expect(guideOf(wizard({ taxYear: 2025 }))).toBeNull()
  })

  it("stays out of the browser code", () => {
    const files = ["app", "components", "lib"].flatMap((folder) =>
      readdirSync(folder, { recursive: true, encoding: "utf8" }).map((file) => `${folder}/${file}`),
    )
    const serverOnly = /from "(@\/lib\/fiscal\/belgium|\.\.?)\/(report|opportunities|tax-form\/guide|guide)"/
    const importers = files.filter((file) => /\.tsx?$/.test(file) && serverOnly.test(readFileSync(file, "utf8")))
    expect(importers.sort()).toEqual([
      "lib/fiscal/belgium/household/calculate.ts",
      "lib/fiscal/belgium/report.ts",
    ])
  })
})

describe("the conditions of an advantage", () => {
  const { report } = answerFor("paid", family)
  it("are given for each one", () => {
    expect(report.opportunities.length).toBeGreaterThan(3)
    for (const { details } of report.opportunities) expect(details?.conditions).toBeTruthy()
  })
  it("name the minimum and the maximum of donations, and open their card", () => {
    const donations = report.opportunities.find(({ id }) => id === "donations")?.details
    expect(donations?.conditions).toMatch(/40 €.*10 %/)
    expect(donations?.topicId).toBe("donations")
  })
})
