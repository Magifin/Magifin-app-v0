import type { TaxResult } from "../types"
import type { TaxRequest } from "./from-wizard"
import { buildTaxResult } from "./result"
import { createRuleBook } from "./rule-book"
import { fetchMunicipalities, fetchRules } from "./rules-database"

export class UnknownMunicipalityError extends Error {}

/** Server only: the tax of a household, with the rules and the municipal rate from the database */
export async function calculateHousehold(
  { municipality, input }: TaxRequest,
): Promise<{ origin: string; result: TaxResult }> {
  const [{ rules, origin }, municipalities] = await Promise.all([
    fetchRules(input.filingYear),
    fetchMunicipalities(input.filingYear),
  ])
  const found = municipalities.find((m) => m.ins_code === municipality)
  if (!found) throw new UnknownMunicipalityError(municipality)
  const household = { ...input, municipalRate: found.rate }
  return { origin, result: buildTaxResult(household, createRuleBook(rules, "wallonia")) }
}
