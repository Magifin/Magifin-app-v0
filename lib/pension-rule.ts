import type { PensionExample } from "@/lib/fiscal/belgium/report-types"

/** The general rule for pension savings. A test compares it with the rules of the tax engine. */
export const PENSION_RATE = 0.3
export const PENSION_AMOUNTS = [300, 600, 900, 1050]

/** What the rule gives for one person who pays enough tax, before Magifin knows any income */
export const generalPensionExample = (payBefore: number): PensionExample => ({
  payBefore,
  filingYear: payBefore + 1,
  people: 1,
  isTopUp: false,
  options: PENSION_AMOUNTS.map((amount) => ({
    perPerson: amount,
    paid: amount,
    gain: Math.round(amount * PENSION_RATE),
  })),
})
