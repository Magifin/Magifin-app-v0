/**
 * Belgium tax scale and municipal rates. Amounts per year are in year-rules.ts.
 */

import type { TaxBracket } from "@/lib/fiscal/core/types"
import { getYearRules } from "./year-rules"

export type BelgiumRegion = "flanders" | "wallonia" | "brussels"

/**
 * Regional surcharges (centimes additionnels / opcentiemen)
 * 
 * P2: Updated rates based on confirmed regional tax rates
 * - Flanders: 7.0% average communal tax
 * - Wallonia: 7.5% additional tax on federal tax (per specification)
 * - Brussels: 8.0% average communal tax
 * 
 * TODO: Replace with actual municipality lookup for precision
 */
export const REGION_SURCHARGE: Record<BelgiumRegion, number> = {
  flanders: 0.07,
  wallonia: 0.075,
  brussels: 0.08,
}

/**
 * Get the regional surcharge rate for a given region
 */
export function getRegionalSurchargeRate(region: BelgiumRegion): number {
  return REGION_SURCHARGE[region] ?? 0
}

/** Federal brackets of a declaration year */
export function getFederalBrackets(fiscalYear: number): TaxBracket[] {
  return getYearRules(fiscalYear).brackets
}

/**
 * Flat-rate work expenses of employees (art. 51 CIR 92), deducted before the
 * tax scale is applied.
 */
export function calculateProfessionalExpenses(grossIncome: number, fiscalYear: number): number {
  if (grossIncome <= 0) return 0
  const { rate, max } = getYearRules(fiscalYear).workExpenses
  return Math.min(grossIncome * rate, max)
}
