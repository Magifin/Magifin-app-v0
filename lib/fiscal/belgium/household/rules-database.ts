import wallonia from "../data/municipalities-wallonia.json"
import { UnsupportedFiscalYearError, fiscalRules, type FiscalRule } from "./rule-book"

/**
 * The rules have their own Supabase project, separate from the one with user data.
 * This key is public and can only read.
 */
const URL = process.env.FISCAL_RULES_URL ?? "https://zoxjrecwpkzqjzltytkj.supabase.co"
const KEY =
  process.env.FISCAL_RULES_PUBLISHABLE_KEY ?? "sb_publishable_CbSJHqO_2eNWP-f4b_FOUQ_B39i4_Fh"

export interface Municipality {
  ins_code: string
  name: string
  rate: number
}

/** "copy": the database could not be reached, so the copy in the code was used */
export type RulesOrigin = "database" | "copy"

async function read<T>(query: string): Promise<T[]> {
  const response = await fetch(`${URL}/rest/v1/${query}`, {
    headers: { apikey: KEY },
    signal: AbortSignal.timeout(5000),
    next: { revalidate: 3600 },
  } as RequestInit)
  if (!response.ok) throw new Error(`Fiscal rules database: HTTP ${response.status}`)
  return response.json()
}

async function readOrCopy<T>(query: string, copy: () => T[]) {
  try {
    const rows = await read<T>(query)
    return { rows, origin: "database" as RulesOrigin }
  } catch (e) {
    console.error("Fiscal rules database not reached, using the copy", e)
    return { rows: copy(), origin: "copy" as RulesOrigin }
  }
}

/** A year can be in the database before the app has its own copy */
function copyOf(filingYear: number): FiscalRule[] {
  try {
    return fiscalRules(filingYear)
  } catch {
    return []
  }
}

/** Rules of one filing year, for the whole country and for each region */
export async function fetchRules(filingYear: number) {
  const { rows, origin } = await readOrCopy<Omit<FiscalRule, "id"> & { rule_id: string }>(
    `fiscal_rules?filing_year=eq.${Number(filingYear)}&select=rule_id,region,value,unit,status,source`,
    () => fiscalRules(filingYear).map(({ id, ...rule }) => ({ ...rule, rule_id: id })),
  )
  if (rows.length === 0) throw new UnsupportedFiscalYearError(filingYear)
  const rules: FiscalRule[] = rows.map(({ rule_id, ...rule }) => ({
    ...rule,
    id: rule_id,
    value: Number(rule.value),
  }))
  // Just after a release, the cached answer can be older than the code and miss new rules
  const known = new Set(rules.map((rule) => `${rule.region}/${rule.id}`))
  const added = copyOf(filingYear).filter((rule) => !known.has(`${rule.region}/${rule.id}`))
  return { rules: [...rules, ...added], origin }
}

/** Municipalities of Wallonia with their tax rate: 0.08 is 8% */
export async function fetchMunicipalities(filingYear: number): Promise<Municipality[]> {
  const { rows } = await readOrCopy<Municipality>(
    `municipal_tax_rates?filing_year=eq.${Number(filingYear)}&region=eq.wallonia&select=ins_code,name,rate&order=name`,
    () => {
      fiscalRules(filingYear)
      return wallonia.municipalities.map(({ ins, name, rate, rate2025 = rate }) => ({
        ins_code: ins,
        name,
        rate: filingYear === 2025 ? rate2025 : rate,
      }))
    },
  )
  return rows.map((row) => ({ ...row, rate: Number(row.rate) }))
}
