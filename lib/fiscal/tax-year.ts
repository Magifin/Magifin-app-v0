/**
 * taxYear = declaration year (exercice d'imposition)
 * incomeYear = taxYear - 1 (année des revenus)
 */

/** Years with rules in the fiscal rules database, newest first */
export const SUPPORTED_TAX_YEARS = [2027, 2026, 2025]

/** Years whose official tax form was checked line by line, so Magifin can say what to copy */
export const FILING_GUIDE_YEARS = [2026]

/** Years whose official tax form is not published yet: some rules can still change */
const PROVISIONAL_TAX_YEARS = [2027]

export function isProvisionalTaxYear(taxYear: number | null): boolean {
  return taxYear !== null && PROVISIONAL_TAX_YEARS.includes(taxYear)
}

export function getDefaultTaxYear(): number {
  return SUPPORTED_TAX_YEARS[0]
}

export function getAvailableTaxYears(): number[] {
  return SUPPORTED_TAX_YEARS
}
