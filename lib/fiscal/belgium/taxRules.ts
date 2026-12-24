/**
 * Limits used by the optimisation suggestions.
 * Pension and service voucher amounts come from rules/year-rules.ts, so the
 * suggestions and the tax engine always agree.
 */

import { getDefaultTaxYear } from "@/lib/fiscal/tax-year"
import {
  SERVICE_VOUCHERS_WALLONIA,
  getPensionCredit,
  getServiceVouchersCredit,
  getYearRules,
  isSupportedFiscalYear,
} from "./rules/year-rules"

// Provisional: the legal limit is per day of childcare, which the wizard does not ask yet
const CHILDCARE_MAX_ELIGIBLE_AMOUNT = 4100
const CHILDCARE_RATE = 0.45

/** Pension savings that give the 30% reduction. 0 when the year has no rules. */
export function getPensionMaxContribution(year?: number | null): number {
  const target = year ?? getDefaultTaxYear()
  return isSupportedFiscalYear(target) ? getYearRules(target).pensionStandard.max : 0
}

/** Tax reduction for a pension contribution. 0 when the year has no rules. */
export function getPensionReduction(contribution: number, year?: number | null): number {
  const target = year ?? getDefaultTaxYear()
  return isSupportedFiscalYear(target) ? getPensionCredit(contribution, target) : 0
}

/** Number of service vouchers that give a reduction, by wizard region label */
export function getServiceVouchersMax(region: string | null): number {
  return region === "Wallonie" ? SERVICE_VOUCHERS_WALLONIA.maxVouchers : 0
}

/** Tax reduction for a number of service vouchers, by wizard region label */
export function getServiceVouchersReduction(vouchers: number, region: string | null): number {
  return region === "Wallonie" ? getServiceVouchersCredit(vouchers, "wallonia") : 0
}

export function getChildcareMaxEligibleAmount(): number {
  return CHILDCARE_MAX_ELIGIBLE_AMOUNT
}

export function getChildcareDeductionRate(): number {
  return CHILDCARE_RATE
}
