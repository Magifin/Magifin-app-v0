import { describe, expect, it } from "vitest"
import { SUPPORTED_TAX_YEARS } from "@/lib/fiscal/tax-year"
import { advanceFields } from "@/lib/wizard/person-fields"

const last = (year: number) => advanceFields(year).slice(2).map(({ label }) => label)

describe("dates of the payments in advance", () => {
  it("follows the calendar of each income year", () => {
    expect(last(2025)).toEqual(["Du 11 juillet au 10 octobre", "Du 11 octobre au 20 décembre"])
    expect(last(2026)).toEqual(["Du 11 juillet au 10 octobre", "Du 11 octobre au 22 décembre"])
    expect(last(2027)).toEqual(["Du 11 juillet au 12 octobre", "Du 13 octobre au 21 décembre"])
  })

  it("has dates for every supported year", () => {
    for (const year of SUPPORTED_TAX_YEARS) expect(last(year)[1]).toContain("décembre")
  })
})
