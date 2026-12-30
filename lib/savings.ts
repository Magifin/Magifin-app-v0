/**
 * What regular savings become. Payments at the end of each period, one constant effective yearly rate,
 * no costs, taxes or inflation. Nothing is rounded before the end, except the payment that is asked for.
 */
export interface SavingsPlan {
  start: number
  payment: number
  /** Payments in a year: 52, 24, 12 or 1. 0 without regular payments. */
  perYear: number
  years: number
  /** 0.02 for 2 % a year */
  rate: number
}

export interface SavingsYear {
  year: number
  paid: number
  capital: number
}

/** What 1 € at the end of each period becomes */
function annuity(rate: number, perYear: number, years: number): number {
  if (perYear === 0) return 0
  const periodRate = (1 + rate) ** (1 / perYear) - 1
  return Math.abs(periodRate) < 1e-12 ? perYear * years : ((1 + rate) ** years - 1) / periodRate
}

export function savingsAfter({ start, payment, perYear, rate }: Omit<SavingsPlan, "years">, years: number): SavingsYear {
  return {
    year: years,
    paid: start + payment * perYear * years,
    capital: start * (1 + rate) ** years + payment * annuity(rate, perYear, years),
  }
}

/** One line a year, from today */
export const savingsByYear = (plan: SavingsPlan) =>
  Array.from({ length: plan.years + 1 }, (_, year) => savingsAfter(plan, year))

/** What to pay each time to reach the target, up to the next cent. 0 when the first amount is enough. */
export function paymentFor(target: number, { start, perYear, years, rate }: Omit<SavingsPlan, "payment">): number {
  const missing = target - start * (1 + rate) ** years
  if (missing <= 0) return 0
  // A calculation in decimals can end a hair above a round cent
  return Math.ceil((missing / annuity(rate, perYear, years)) * 100 - 1e-6) / 100
}

/** What an amount of later can buy, in euros of today */
export const inEurosOfToday = (amount: number, inflation: number, years: number) => amount / (1 + inflation) ** years

export const yearsInEurosOfToday = (years: SavingsYear[], inflation: number): SavingsYear[] =>
  years.map(({ year, paid, capital }) => ({
    year,
    paid: inEurosOfToday(paid, inflation, year),
    capital: inEurosOfToday(capital, inflation, year),
  }))
