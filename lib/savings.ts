/**
 * What regular savings become. Payments at the end of each month, one constant effective yearly rate,
 * no costs, taxes or inflation. Nothing is rounded before the end, except the monthly payment that is asked for.
 */
export interface SavingsPlan {
  start: number
  monthly: number
  years: number
  /** 0.02 for 2 % a year */
  rate: number
}

/** What 1 € at the end of each month becomes */
function annuity(rate: number, months: number): number {
  const monthlyRate = (1 + rate) ** (1 / 12) - 1
  return Math.abs(monthlyRate) < 1e-12 ? months : ((1 + monthlyRate) ** months - 1) / monthlyRate
}

export function savingsAfter({ start, monthly, rate }: Omit<SavingsPlan, "years">, years: number) {
  const paid = start + monthly * 12 * years
  return { year: years, paid, capital: start * (1 + rate) ** years + monthly * annuity(rate, 12 * years) }
}

/** One line a year, from today */
export const savingsByYear = (plan: SavingsPlan) =>
  Array.from({ length: plan.years + 1 }, (_, year) => savingsAfter(plan, year))

/** What to pay each month to reach the target, up to the next cent. 0 when the first amount is enough. */
export function monthlyFor(target: number, { start, years, rate }: Omit<SavingsPlan, "monthly">): number {
  const missing = target - start * (1 + rate) ** years
  if (missing <= 0) return 0
  // A calculation in decimals can end a hair above a round cent
  return Math.ceil((missing / annuity(rate, 12 * years)) * 100 - 1e-6) / 100
}

/** What an amount of later can buy, in euros of today */
export const inEurosOfToday = (amount: number, inflation: number, years: number) => amount / (1 + inflation) ** years
