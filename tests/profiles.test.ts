import { describe, expect, it } from "vitest"
import { computeHouseholdTax } from "@/lib/fiscal/belgium/household/compute"
import type { HouseholdInput } from "@/lib/fiscal/belgium/household/types"
import profiles from "./fixtures/profiles.json"

/**
 * 20 invented households. The expected balances were calculated a second time, by a separate program
 * written from the articles of the law. They are not results of Tax-Calc.
 */
describe.each(profiles)("$name", ({ input, balance }) => {
  it.each(Object.entries(balance))("declaration %s", (year, expected) => {
    const household = { ...input, filingYear: Number(year), municipalRate: 0.08 } as unknown as HouseholdInput
    expect(Math.abs(computeHouseholdTax(household).balance - expected)).toBeLessThan(0.02)
  })
})
