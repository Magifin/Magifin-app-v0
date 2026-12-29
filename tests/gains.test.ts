import { describe, expect, it } from "vitest"
import { computeHouseholdTax } from "@/lib/fiscal/belgium/household/compute"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { loadRuleBook } from "@/lib/fiscal/belgium/household/rule-book"
import { getNeededDocuments } from "@/lib/dashboard-items"
import { withDefaultAnswers } from "@/lib/wizard/answers"
import { readAnswers } from "@/lib/wizard/read-answers"
import {
  applyGains,
  changeGains,
  changeHolding,
  countGains,
  gainOfSale,
  gainsOf,
  isGainsUsed,
  replaceStatementFile,
  taxGains,
  type GainDetails,
} from "@/lib/wizard/gains"

const FILE = "11111111-1111-4111-8111-111111111111"
const OTHER = "22222222-2222-4222-8222-222222222222"

const base = withDefaultAnswers({
  taxYear: 2027,
  region: "Wallonie",
  municipality: "63035",
  status: "Salarie",
  householdSituation: "Isole",
  annualGrossIncome: 45_000,
  taxesAlreadyPaid: 12_000,
})
const BANK: GainDetails = {
  chosen: ["bank"],
  holdings: { bank: { statements: [{ up: 14_000, down: 2_000, held: 1_400, fileId: FILE }], sales: [] } },
  isUsed: false,
}
const CRYPTO: GainDetails = {
  chosen: ["crypto"],
  holdings: {
    crypto: {
      statements: [],
      sales: [
        { isOld: true, price: 18_000, value: 6_500 },
        { isOld: false, price: 2_000, value: 3_200 },
      ],
    },
  },
  isUsed: false,
}
const rule = loadRuleBook(2027, "Wallonie")
const taxOf = (details: GainDetails) =>
  taxGains(countGains(details), rule("capital_gain_exempt_max"), rule("capital_gain_rate"))

function balance(answers: typeof base) {
  const mapping = mapWizardAnswers(answers)
  if (mapping.status !== "ready") throw new Error("Not ready")
  return computeHouseholdTax({ ...mapping.request.input, municipalRate: 0 })
}

describe("the gain on sold investments", () => {
  it("counts since 31 December 2025 for something older", () => {
    expect(gainOfSale({ isOld: true, price: 125, value: 120 })).toBe(5)
    // A higher purchase price lowers the gain, and never makes a loss: the example of the banks
    expect(gainOfSale({ isOld: true, price: 125, value: 120, paid: 150 })).toBe(0)
    expect(gainOfSale({ isOld: true, price: 125, value: 100, paid: 110 })).toBe(15)
    expect(gainOfSale({ isOld: true, price: 110, value: 120, paid: 150 })).toBe(-10)
    expect(gainOfSale({ isOld: true, price: 125, value: 120, paid: 90 })).toBe(5)
    // The value of the end of 2025 says nothing about something newer
    expect(gainOfSale({ isOld: false, price: 125, value: 100, paid: 110 })).toBe(25)
    expect(gainOfSale({ isOld: false, price: 0, value: 100 })).toBe(-100)
    expect(gainOfSale({ isOld: false, value: 100 })).toBeNull()
  })

  it("gives back what the bank withheld too much", () => {
    expect(countGains(BANK)).toEqual({ up: 14_000, down: 2_000, net: 12_000, held: 1_400 })
    expect(taxOf(BANK)).toEqual({ free: 10_000, taxed: 2_000, tax: 200, back: 1_200 })
  })

  it("leaves tax to pay when nothing was withheld", () => {
    expect(countGains(CRYPTO)).toEqual({ up: 11_500, down: 1_200, net: 10_300, held: 0 })
    expect(taxOf(CRYPTO)).toMatchObject({ taxed: 300, tax: 30, back: -30 })
  })

  it("adds up several banks, and takes the losses of one from the gains of another", () => {
    const all = {
      ...BANK,
      chosen: ["bank" as const, "crypto" as const],
      holdings: {
        bank: { statements: [{ up: 14_000, held: 1_400 }, { down: 2_000 }], sales: [] },
        ...CRYPTO.holdings,
      },
    }
    expect(countGains(all)).toEqual({ up: 25_500, down: 3_200, net: 22_300, held: 1_400 })
  })
})

describe("the gain in the declaration", () => {
  const filled = applyGains({ ...base, gainDetails: { you: BANK } }, "you")

  it("changes the result by exactly what was announced", () => {
    expect(filled.you).toMatchObject({ capitalGains: 12_000, capitalGainsTaxWithheld: 1_400 })
    const [before, after] = [balance(base), balance(filled)]
    expect(after.totalTax - before.totalTax).toBeCloseTo(-1_200, 6)
    const crypto = applyGains({ ...base, gainDetails: { you: CRYPTO } }, "you")
    expect(balance(crypto).totalTax - before.totalTax).toBeCloseTo(30, 6)
  })

  it("gives everything back in a year with more losses", () => {
    const loss: GainDetails = {
      ...BANK,
      holdings: { bank: { statements: [{ up: 1_000, down: 3_000, held: 100 }], sales: [] } },
    }
    const answers = applyGains({ ...base, gainDetails: { you: loss } }, "you")
    expect(answers.you).toMatchObject({ capitalGains: 0, capitalGainsTaxWithheld: 100 })
    expect(balance(answers).totalTax - balance(base).totalTax).toBeCloseTo(-100, 6)
    expect(balance(answers).missing).toEqual([])
    expect(readAnswers(JSON.parse(JSON.stringify(answers)))?.you.capitalGains).toBe(0)
  })

  it("follows a later change, but never changes an amount that was typed", () => {
    const more = (details: GainDetails) => changeHolding(details, "bank", { statements: [{ up: 20_000 }] })
    expect(isGainsUsed(filled, "you")).toBe(true)
    expect(changeGains(filled, "you", more).you).toMatchObject({ capitalGains: 20_000, capitalGainsTaxWithheld: undefined })
    // Also after an amount was cleared to type it again
    const cleared = changeGains(filled, "you", (details) => changeHolding(details, "bank", { statements: [{}] }))
    expect(cleared.you.capitalGains).toBeUndefined()
    expect(changeGains(cleared, "you", more).you.capitalGains).toBe(20_000)
    const typed = { ...filled, you: { ...filled.you, capitalGains: 500 } }
    expect(changeGains(typed, "you", more).you.capitalGains).toBe(500)
    expect(changeGains({ ...base, gainDetails: { you: BANK } }, "you", more).you.capitalGains).toBeUndefined()
  })

  it("keeps each person apart", () => {
    const both = applyGains({ ...filled, gainDetails: { ...filled.gainDetails, partner: CRYPTO } }, "partner")
    expect(both.you.capitalGains).toBe(12_000)
    expect(both.partner.capitalGains).toBe(10_300)
  })

  it("survives a save, without anything that does not belong there", () => {
    const saved = JSON.parse(JSON.stringify(filled))
    expect(readAnswers(saved)?.gainDetails).toEqual(filled.gainDetails)
    const odd = {
      you: {
        chosen: ["bank", "castle"],
        holdings: {
          bank: { statements: [{ up: -5, down: "9", held: 3, fileId: "../x" }, "no"], sales: [{ price: 1e12 }] },
          castle: {},
        },
        isUsed: "yes",
      },
      stranger: BANK,
    }
    expect(readAnswers({ ...saved, gainDetails: odd })?.gainDetails).toEqual({
      you: { chosen: ["bank"], holdings: { bank: { statements: [{ held: 3 }], sales: [{ isOld: true }] } }, isUsed: false },
    })
  })

  it("points to the copy in the account, and asks for the statement among the documents", () => {
    const moved = replaceStatementFile(filled.gainDetails, FILE, OTHER)
    expect(gainsOf({ ...filled, gainDetails: moved }, "you").holdings.bank?.statements[0].fileId).toBe(OTHER)
    expect(getNeededDocuments(filled).find(({ id }) => id === "gains")).toMatchObject({ filledIn: true })
    expect(getNeededDocuments(base).find(({ id }) => id === "gains")).toBeUndefined()
  })
})
