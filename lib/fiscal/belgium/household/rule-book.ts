import rules2026 from "../data/2026.json"
import rules2027 from "../data/2027.json"
import { UnsupportedFiscalYearError } from "../rules/year-rules"

/** One amount or rate. Same shape as a row of the `fiscal_rules` table. */
export interface FiscalRule {
  id: string
  region: string
  value: number
  unit: string
  status: string
  source: string
}

/** Reads one rule. Throws when the rule is missing, so a gap never counts as 0. */
export type RuleBook = (id: string) => number

const FILES: Record<number, FiscalRule[]> = {
  2026: rules2026.rules,
  2027: rules2027.rules,
}

export function createRuleBook(rules: FiscalRule[], region = "wallonia"): RuleBook {
  const values = new Map(
    rules.filter((r) => r.region === "all" || r.region === region).map((r) => [r.id, r.value]),
  )
  return (id) => {
    const value = values.get(id)
    if (value === undefined) throw new Error(`Missing fiscal rule: ${id} (${region})`)
    return value
  }
}

/** Rules of one filing year: 2027 is the income of 2026. */
export function loadRuleBook(filingYear: number, region = "wallonia"): RuleBook {
  const rules = FILES[filingYear]
  if (!rules) throw new UnsupportedFiscalYearError(filingYear)
  return createRuleBook(rules, region)
}
