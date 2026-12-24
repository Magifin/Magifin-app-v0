/**
 * Belgian tax rules by declaration year.
 *
 * Single source of every amount the engine uses. The key is the declaration
 * year (exercice d'imposition): 2027 covers the income of 2026.
 *
 * Amounts come from the "05 Fiscal Rules by year" sheet, which lists the source
 * of each one. Never let one year fall back to another year's amounts.
 */

import type { TaxBracket } from "@/lib/fiscal/core/types"

export interface CappedRate {
  /** Maximum amount taken into account, in euros */
  max: number
  rate: number
}

export interface YearRules {
  /** Federal income tax scale (art. 130 CIR 92) */
  brackets: TaxBracket[]
  /** Tax-free amount per person (art. 131) */
  exemptBase: number
  /** Scale applied to the tax-free amount (art. 134) */
  exemptBrackets: TaxBracket[]
  /** Total extra tax-free amount for 1, 2, 3 and 4 children (art. 132) */
  childSupplements: readonly [number, number, number, number]
  /** Extra tax-free amount for each child after the fourth */
  childSupplementExtra: number
  /** Flat-rate work expenses of employees (art. 51) */
  workExpenses: CappedRate
  /** Pension savings up to the standard ceiling (art. 145/8) */
  pensionStandard: CappedRate
  /** Pension savings above the standard ceiling: this rate applies to the full payment */
  pensionHigh: CappedRate
}

function scale(limits: number[], rates: number[]): TaxBracket[] {
  return rates.map((rate, i) => ({ upTo: limits[i] ?? Infinity, rate }))
}

const INCOME_RATES = [0.25, 0.4, 0.45, 0.5]
const EXEMPT_RATES = [0.25, 0.3, 0.4, 0.45, 0.5]

const YEAR_RULES: Record<number, YearRules> = {
  // Income 2023
  2024: {
    brackets: scale([15_200, 26_830, 46_440], INCOME_RATES),
    exemptBase: 10_160,
    exemptBrackets: scale([10_680, 15_200, 25_330, 46_440], EXEMPT_RATES),
    childSupplements: [1_850, 4_760, 10_660, 17_250],
    childSupplementExtra: 6_580,
    workExpenses: { max: 5_520, rate: 0.3 },
    pensionStandard: { max: 990, rate: 0.3 },
    pensionHigh: { max: 1_270, rate: 0.25 },
  },
  // Income 2024
  2025: {
    brackets: scale([15_820, 27_920, 48_320], INCOME_RATES),
    exemptBase: 10_570,
    exemptBrackets: scale([11_120, 15_820, 26_360, 48_320], EXEMPT_RATES),
    childSupplements: [1_920, 4_950, 11_090, 17_940],
    childSupplementExtra: 6_850,
    workExpenses: { max: 5_750, rate: 0.3 },
    pensionStandard: { max: 1_020, rate: 0.3 },
    pensionHigh: { max: 1_310, rate: 0.25 },
  },
  // Income 2025
  2026: {
    brackets: scale([16_320, 28_800, 49_840], INCOME_RATES),
    exemptBase: 10_910,
    exemptBrackets: scale([11_460, 16_320, 27_190, 49_840], EXEMPT_RATES),
    childSupplements: [1_980, 5_110, 11_440, 18_510],
    childSupplementExtra: 7_070,
    workExpenses: { max: 5_930, rate: 0.3 },
    pensionStandard: { max: 1_050, rate: 0.3 },
    pensionHigh: { max: 1_350, rate: 0.25 },
  },
  // Income 2026. Includes the law of 15 July 2026 on the tax-free amount.
  2027: {
    brackets: scale([16_720, 29_510, 51_070], INCOME_RATES),
    exemptBase: 11_550,
    exemptBrackets: scale([11_750, 16_720, 27_860, 51_070], EXEMPT_RATES),
    childSupplements: [2_130, 5_130, 11_440, 18_510],
    childSupplementExtra: 7_070,
    workExpenses: { max: 6_070, rate: 0.3 },
    pensionStandard: { max: 1_050, rate: 0.3 },
    pensionHigh: { max: 1_350, rate: 0.25 },
  },
}

export const SUPPORTED_FISCAL_YEARS = Object.keys(YEAR_RULES).map(Number)

export class UnsupportedFiscalYearError extends Error {
  constructor(year: unknown) {
    super(`No tax rules for declaration year ${String(year)}`)
    this.name = "UnsupportedFiscalYearError"
  }
}

export function isSupportedFiscalYear(year: unknown): year is number {
  return typeof year === "number" && Object.hasOwn(YEAR_RULES, year)
}

/** Rules of one declaration year. Throws when the year has no rules. */
export function getYearRules(year: number): YearRules {
  if (!isSupportedFiscalYear(year)) throw new UnsupportedFiscalYearError(year)
  return YEAR_RULES[year]
}

/** Extra tax-free amount for a number of dependent children */
export function getChildSupplement(children: number, year: number): number {
  const count = Math.floor(children)
  if (!(count > 0)) return 0
  const { childSupplements, childSupplementExtra } = getYearRules(year)
  const listed = Math.min(count, childSupplements.length)
  return childSupplements[listed - 1] + (count - listed) * childSupplementExtra
}

/** Tax reduction for pension savings */
export function getPensionCredit(contribution: number, year: number): number {
  if (!(contribution > 0)) return 0
  const { pensionStandard, pensionHigh } = getYearRules(year)
  if (contribution <= pensionStandard.max) return contribution * pensionStandard.rate
  return Math.min(contribution, pensionHigh.max) * pensionHigh.rate
}

/**
 * Service vouchers (art. 145/21): a fixed reduction per voucher.
 * Only Wallonia has verified rules. Flanders ended the reduction, and the
 * Brussels amounts are still missing, so both give no reduction.
 */
export const SERVICE_VOUCHERS_WALLONIA = { reductionPerVoucher: 0.9, maxVouchers: 150 }

export function getServiceVouchersCredit(vouchers: number, region: string): number {
  if (region !== "wallonia" || !(vouchers > 0)) return 0
  const { reductionPerVoucher, maxVouchers } = SERVICE_VOUCHERS_WALLONIA
  return Math.min(Math.floor(vouchers), maxVouchers) * reductionPerVoucher
}
