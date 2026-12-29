import type { PensionExample } from "@/lib/fiscal/belgium/report-types"

/** The general rule for pension savings. A test compares it with the rules of the tax engine. */
export const PENSION_RATE = 0.3
export const PENSION_MAX = 1050
/** The last year of payment with official maximums. Later years keep them until the new ones are known. */
export const PENSION_OFFICIAL_UNTIL = 2026
/** An earlier maximum, to show that it changes from year to year */
export const PENSION_MAX_BEFORE = { year: 2024, max: 1020 }
/** The higher maximum of the law, at a lower rate for the whole amount */
export const PENSION_HIGH = { max: 1350, rate: 0.25 }
const LIMITS = { low: PENSION_MAX, lowRate: PENSION_RATE, high: PENSION_HIGH.max, highRate: PENSION_HIGH.rate }

/** Everyone chooses the amount. Below this, the slider is of no use. */
export const PENSION_MIN = 100
/** The slider goes from ten to ten */
export const PENSION_STEP = 10

export function pensionRange({ options }: PensionExample) {
  return { min: options[0].perPerson, max: options[options.length - 1].perPerson }
}

/** What this amount brings. Between two calculated amounts, the tax goes down in a straight line. */
export function pensionAt(example: PensionExample, amount: number): PensionExample["options"][number] {
  const { min, max } = pensionRange(example)
  const perPerson = Math.min(Math.max(amount, min), max)
  const next = example.options.findIndex((option) => option.perPerson >= perPerson)
  const high = example.options[next]
  if (high.perPerson === perPerson) return high
  const low = example.options[next - 1]
  const share = (perPerson - low.perPerson) / (high.perPerson - low.perPerson)
  const between = (from: number, to: number) => from + (to - from) * share
  return { perPerson, paid: between(low.paid, high.paid), gain: between(low.gain, high.gain) }
}

/** From here, paying more no longer lowers the tax: there is no tax left to lower */
export function usefulPensionMax({ options }: PensionExample): number {
  const most = Math.max(...options.map(({ gain }) => gain))
  return options.find(({ gain }) => gain > most - 0.01)!.perPerson
}

/** The amount to start with: the one of last time, or the most that is useful at the best rate. The person chooses. */
export function suggestedPension(example: PensionExample): number {
  const { min } = pensionRange(example)
  const { before, limits, options } = example
  const most = usefulPensionMax({ ...example, options: options.filter(({ perPerson }) => perPerson <= limits.low) })
  return !before || before.isMax ? most : Math.round(Math.min(Math.max(before.perPerson, min), most))
}

/** Above the first maximum: what that brings, compared with stopping there. Null up to that maximum. */
export function aboveFirstMax(example: PensionExample, amount: number) {
  if (amount <= example.limits.low) return null
  const first = pensionAt(example, example.limits.low)
  const chosen = pensionAt(example, amount)
  return {
    extraPaid: chosen.paid - first.paid,
    extraGain: chosen.gain - first.gain,
    /** The difference between the two amounts as the page shows them, in whole euros */
    shownGain: Math.round(chosen.gain) - Math.round(first.gain),
  }
}

/** The amount on screen: the one chosen on this page or on another one for the same year, or the suggested one */
export function startingPension(
  example: PensionExample,
  choice: { year: number; amount: number } | null,
  chosenHere: number | null = null,
): number {
  const { min, max } = pensionRange(example)
  const chosen = chosenHere ?? (choice?.year === example.payBefore ? choice.amount : null)
  return chosen === null ? suggestedPension(example) : Math.min(Math.max(chosen, min), max)
}

/** What the rule gives for one person who pays enough tax, before Magifin knows any income */
export const generalPensionExample = (payBefore: number): PensionExample => ({
  payBefore,
  filingYear: payBefore + 1,
  people: 1,
  isTopUp: false,
  before: null,
  incomeYear: null,
  limits: LIMITS,
  options: [PENSION_MIN, PENSION_MAX, PENSION_MAX + 1, PENSION_HIGH.max].map((amount) => ({
    perPerson: amount,
    paid: amount,
    gain: amount * (amount > PENSION_MAX ? PENSION_HIGH.rate : PENSION_RATE),
  })),
})
