import { describe, expect, it } from "vitest"
import { loadRuleBook } from "@/lib/fiscal/belgium/household/rule-book"
import { DIVIDEND_TAX_RATE, receivedFromDividendTax, taxOnReceivedDividends } from "@/lib/wizard/dividends"

describe("dividends as they arrived on the account", () => {
  it.each([2025, 2026, 2027])("uses the rate of the tax rules, declaration %i", (year) => {
    expect(loadRuleBook(year)("dividend_withholding_rate")).toBe(DIVIDEND_TAX_RATE)
  })
  it("calculates the tax that was withheld", () => {
    // 400 received is 571.43 before tax
    expect(taxOnReceivedDividends(400)).toBe(171.43)
    expect(receivedFromDividendTax(171.43)).toBe(400)
    expect(taxOnReceivedDividends(0)).toBe(0)
  })
})
