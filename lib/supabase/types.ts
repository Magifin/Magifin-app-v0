import type { FilingProgress } from "@/lib/filing-progress"
import type { WizardAnswers } from "@/lib/wizard-store"
import type { TaxResult } from "@/lib/fiscal/belgium/types"

/**
 * Database types for Supabase tables
 */

export interface Profile {
  id: string
  email: string | null
  first_name: string | null
  last_name: string | null
  created_at: string
  updated_at: string
}

export interface Simulation {
  id: string
  user_id: string
  tax_year: number
  name: string
  description: string | null
  wizard_answers: WizardAnswers & { filing?: FilingProgress }
  tax_result: TaxResult
  /** Not used any more: the advantages come from the tax result */
  optimisations: unknown
  created_at: string
  updated_at: string
}

export interface SimulationInsert {
  user_id: string
  tax_year: number
  name: string
  description?: string | null
  wizard_answers: WizardAnswers
  tax_result: TaxResult
}

export interface SimulationUpdate {
  name?: string
  description?: string | null
  wizard_answers?: WizardAnswers
  tax_result?: TaxResult
  updated_at?: string
}

/** A file that the user keeps in Magifin. The file itself is in private storage, at `path`. */
export interface StoredDocument {
  id: string
  category: "income" | "advantages" | "proofs" | "official" | "other"
  /** Year of the income */
  tax_year: number | null
  name: string
  path: string
  mime_type: string
  size: number
  created_at: string
}

// Re-export tax year functions to maintain backwards compatibility
export { getDefaultTaxYear, getAvailableTaxYears } from "@/lib/fiscal/tax-year"
