/**
 * Belgium Tax Credits Calculator
 * 
 * Handles calculation of tax credits that are applied AFTER tax calculation.
 * Unlike deductions, credits reduce tax directly.
 */

import { clampNonNegative } from "@/lib/fiscal/core/validation"
import { calculateChildcareDeductionBenefit } from "../rules/deductions"
import { getPensionCredit, getServiceVouchersCredit } from "../rules/year-rules"
import type { BelgiumRegion } from "../rules/brackets"

/**
 * Input for tax credit calculation
 */
export interface TaxCreditInput {
  /** Declaration year */
  fiscalYear: number
  region: BelgiumRegion
  pensionContribution?: number
  /** Number of service vouchers bought in the income year */
  serviceVouchersCount?: number
  /** Total annual childcare expenses (euros). */
  childcareCost?: number
}

/**
 * Result of tax credit calculation
 */
export interface TaxCreditResult {
  /** Total tax credits */
  totalCredits: number
  /** Pension savings credit (30% or 25% of the contribution) */
  pensionCredit: number
  /** Service vouchers credit (fixed amount per voucher, by region) */
  serviceVouchersCredit: number
  /** Childcare deduction benefit (45% of eligible cost) */
  childcareDeduction: number
}

/**
 * Calculate all applicable tax credits for Belgium
 * 
 * Childcare expenses are deductible at 45% rate up to yearly max.
 * 
 * @param input - Tax credit inputs
 * @returns Total credits and breakdown
 */
export function calculateAllTaxCredits(input: TaxCreditInput): TaxCreditResult {
  const pensionCredit = getPensionCredit(
    clampNonNegative(input.pensionContribution ?? 0),
    input.fiscalYear
  )

  const serviceVouchersCredit = getServiceVouchersCredit(
    clampNonNegative(input.serviceVouchersCount ?? 0),
    input.region
  )

  // Childcare deduction benefit (45% of eligible cost)
  const childcareDeduction = calculateChildcareDeductionBenefit(
    clampNonNegative(input.childcareCost ?? 0)
  )

  return {
    pensionCredit,
    serviceVouchersCredit,
    childcareDeduction,
    totalCredits: clampNonNegative(pensionCredit + serviceVouchersCredit + childcareDeduction),
  }
}
