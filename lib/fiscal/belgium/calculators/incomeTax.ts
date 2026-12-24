/**
 * Belgium Income Tax Calculator
 * 
 * Handles progressive tax bracket calculations for federal income tax.
 */

import type { TaxBracket } from "@/lib/fiscal/core/types"
import { clampNonNegative } from "@/lib/fiscal/core/validation"
import { getFederalBrackets, getRegionalSurchargeRate, type BelgiumRegion } from "../rules/brackets"
import { getChildSupplement, getYearRules } from "../rules/year-rules"

/**
 * Calculate progressive tax using tax brackets
 * 
 * @param taxableIncome - The taxable income after deductions
 * @param brackets - Array of tax brackets to apply
 * @returns The calculated tax amount
 */
export function calculateProgressiveTax(
  taxableIncome: number,
  brackets: TaxBracket[]
): number {
  const safeIncome = clampNonNegative(taxableIncome)
  
  let remaining = safeIncome
  let previousCap = 0
  let tax = 0

  for (const bracket of brackets) {
    const cap = bracket.upTo
    const slice = Math.min(remaining, cap - previousCap)

    if (slice > 0) {
      tax += slice * bracket.rate
      remaining -= slice
    }

    previousCap = cap
    if (remaining <= 0) break
  }

  return tax
}

/**
 * Calculate federal income tax
 * 
 * @param taxableIncome - The taxable income after deductions
 * @param fiscalYear - Declaration year
 * @returns The federal tax amount
 */
export function calculateFederalTax(
  taxableIncome: number,
  fiscalYear: number
): number {
  const brackets = getFederalBrackets(fiscalYear)
  return calculateProgressiveTax(taxableIncome, brackets)
}

/**
 * Calculate regional surcharge on federal tax
 * 
 * @param federalTax - The federal tax amount
 * @param region - The taxpayer's region
 * @returns The regional surcharge amount
 */
export function calculateRegionalSurcharge(
  federalTax: number,
  region: BelgiumRegion
): number {
  const rate = getRegionalSurchargeRate(region)
  return clampNonNegative(federalTax * rate)
}

/**
 * Calculate total income tax (federal + regional + quotité credit)
 *
 * The tax-free amount is converted into a credit with its own scale (art. 134 CIR 92).
 * 
 * Calculation order:
 * 1. Calculate federal tax on full taxable income (no income reduction)
 * 2. Subtract the credit for the tax-free amount: federalTax - quotiteCredit = netFederal
 * 3. Apply regional surcharge on netFederal (post-credit)
 * 4. Return netFederal + surcharge as totalTax
 *
 * @param taxableIncome - Taxable income BEFORE any quotité reduction
 * @param region        - The taxpayer's region
 * @param fiscalYear    - Declaration year
 * @returns Federal tax, quotité credit, net federal, surcharge, and total
 */
export function calculateTotalIncomeTax(
  taxableIncome: number,
  region: BelgiumRegion,
  fiscalYear: number,
  dependents?: number,
): {
  federalTax: number
  quotiteCredit: number
  netFederal: number
  regionalSurcharge: number
  totalTax: number
} {
  const federalTax = calculateFederalTax(taxableIncome, fiscalYear)

  // Tax-free amount: base plus children, limited to the taxable income
  const { exemptBase, exemptBrackets } = getYearRules(fiscalYear)
  const exemptAmount = exemptBase + getChildSupplement(dependents ?? 0, fiscalYear)
  const quotiteCredit = calculateProgressiveTax(
    Math.min(exemptAmount, clampNonNegative(taxableIncome)),
    exemptBrackets
  )

  const netFederal = Math.max(0, federalTax - quotiteCredit)

  // Regional surcharge applied on netFederal (post-credit)
  const regionalSurcharge = calculateRegionalSurcharge(netFederal, region)

  const totalTax = netFederal + regionalSurcharge

  return {
    federalTax,
    quotiteCredit,
    netFederal,
    regionalSurcharge,
    totalTax,
  }
}

/**
 * Get the marginal tax rate for a given income level
 * 
 * @param taxableIncome - The taxable income
 * @param fiscalYear - The fiscal year
 * @returns The marginal tax rate (0-1)
 */
export function getMarginalTaxRate(
  taxableIncome: number,
  fiscalYear: number
): number {
  const brackets = getFederalBrackets(fiscalYear)
  const safeIncome = clampNonNegative(taxableIncome)

  for (const bracket of brackets) {
    if (safeIncome <= bracket.upTo) {
      return bracket.rate
    }
  }

  // Return highest bracket rate if income exceeds all brackets
  return brackets[brackets.length - 1]?.rate ?? 0
}
