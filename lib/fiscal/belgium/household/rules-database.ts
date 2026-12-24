import { UnsupportedFiscalYearError } from "../rules/year-rules"
import { createRuleBook, type FiscalRule, type RuleBook } from "./rule-book"

/**
 * The rules have their own Supabase project, separate from the one with user data.
 * This key is public and can only read.
 */
const URL = process.env.FISCAL_RULES_URL ?? "https://zoxjrecwpkzqjzltytkj.supabase.co"
const KEY =
  process.env.FISCAL_RULES_PUBLISHABLE_KEY ?? "sb_publishable_CbSJHqO_2eNWP-f4b_FOUQ_B39i4_Fh"

async function read<T>(query: string): Promise<T[]> {
  const response = await fetch(`${URL}/rest/v1/${query}`, {
    headers: { apikey: KEY },
    next: { revalidate: 3600 },
  } as RequestInit)
  if (!response.ok) throw new Error(`Fiscal rules database: HTTP ${response.status}`)
  return response.json()
}

/** Rules of one filing year, from the rules database */
export async function fetchRuleBook(filingYear: number, region = "wallonia"): Promise<RuleBook> {
  const rows = await read<Omit<FiscalRule, "id"> & { rule_id: string }>(
    `fiscal_rules?filing_year=eq.${Number(filingYear)}&select=rule_id,region,value,unit,status,source`,
  )
  if (rows.length === 0) throw new UnsupportedFiscalYearError(filingYear)
  return createRuleBook(
    rows.map(({ rule_id, ...rule }) => ({ ...rule, id: rule_id, value: Number(rule.value) })),
    region,
  )
}

/** Tax rate of a municipality: 0.08 is 8% */
export async function fetchMunicipalRate(filingYear: number, insCode: string): Promise<number> {
  const rows = await read<{ rate: number }>(
    `municipal_tax_rates?filing_year=eq.${Number(filingYear)}&ins_code=eq.${encodeURIComponent(insCode)}&select=rate`,
  )
  if (rows.length === 0) throw new Error(`Unknown municipality: ${insCode} (${filingYear})`)
  return Number(rows[0].rate)
}

/** Municipalities of a region, for the question "Which municipality do you live in?" */
export function fetchMunicipalities(filingYear: number, region = "wallonia") {
  return read<{ ins_code: string; name: string; rate: number }>(
    `municipal_tax_rates?filing_year=eq.${Number(filingYear)}&region=eq.${encodeURIComponent(region)}&select=ins_code,name,rate&order=name`,
  )
}
