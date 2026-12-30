import { expect, it } from "vitest"
import { amountsOf, withAmounts } from "@/lib/wizard/kept-amounts"

it("brings back the amounts of a closed choice for both people, and nothing else", () => {
  const before = { you: { foreignDividends: 1_500, pension: 9_000 }, partner: { foreignDividends: 200 } }
  const kept = amountsOf(before, ["foreignDividends"])
  expect(kept).toEqual({ you: { foreignDividends: 1_500 }, partner: { foreignDividends: 200 } })
  const now = { you: { pension: 9_000 }, partner: {} }
  expect(withAmounts(now, kept, ["foreignDividends"])).toEqual(before)
  expect(withAmounts(now, kept, ["dividendTaxWithheld"])).toEqual(now)
  // An amount typed since then stays
  expect(withAmounts({ you: { foreignDividends: 50 }, partner: {} }, kept, ["foreignDividends"]).you).toEqual({ foreignDividends: 50 })
})
