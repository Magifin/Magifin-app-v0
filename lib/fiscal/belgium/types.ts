/** One tax advantage already included in the result */
export interface Saving {
  id: string
  amount: number
}

/** An advantage the household does not use fully */
export interface Suggestion {
  id: string
  label: string
  reason: string
  /** Extra amount to pay to reach the ceiling */
  additionalBase: number
  maxAmount: number
  additionalGain: number
}

/**
 * Breakdown stored with simulations saved before the household engine.
 * New results use `savings`.
 */
export interface AppliedOptimizations {
  pensionCredit: number
  childrenCredit: number
  serviceVouchersCredit: number
  childcareDeduction: number
  total: number
}

/** Result shown in the app and saved with a simulation */
export interface TaxResult {
  /** Taxable income of the household */
  taxableIncome: number
  /** Income tax and municipal tax, before the advantages in `savings` */
  baseTax: number
  /** Income tax and municipal tax, after all advantages. Negative when tax credits are paid back. */
  estimatedTax: number
  appliedOptimizations: AppliedOptimizations
  /** Adds up exactly to baseTax - estimatedTax */
  savings?: Saving[]
  suggestions?: Suggestion[]
  /** Part of estimatedTax that goes to the municipality */
  municipalTax?: number
  /** Part of estimatedTax: surcharge of a self-employed person who paid too little in advance */
  advanceSurcharge?: number
  /** Special social security contribution, on top of estimatedTax */
  socialContribution?: number
  effectiveTaxRate: number
  /** Income tax and special contribution already withheld */
  taxesAlreadyPaid: number
  /** Positive: refund. Negative: still to pay. */
  refundOrBalance: number
  /** Parts of the situation left out of the calculation */
  missing?: string[]
}
