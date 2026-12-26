import { SUPPORTED_TAX_YEARS } from "@/lib/fiscal/tax-year"
import type { WizardAnswers } from "@/lib/wizard/answers"
import { buildTaxAnswer } from "../report"
import type { AccessLevel, TaxAnswer } from "../report-types"
import type { TaxResult } from "../types"
import type { TaxRequest } from "./from-wizard"
import { buildTaxResult } from "./result"
import { createRuleBook } from "./rule-book"
import { fetchMunicipalities, fetchRules } from "./rules-database"

export class UnknownMunicipalityError extends Error {}

const REGION = "wallonia"

async function prepare({ municipality, input }: TaxRequest) {
  const [{ rules, origin }, municipalities] = await Promise.all([
    fetchRules(input.filingYear),
    fetchMunicipalities(input.filingYear),
  ])
  const found = municipalities.find((m) => m.ins_code === municipality)
  if (!found) throw new UnknownMunicipalityError(municipality)
  return { origin, household: { ...input, municipalRate: found.rate }, rule: createRuleBook(rules, REGION) }
}

/** Server only: the tax of a household, with the rules and the municipal rate from the database */
export async function calculateHousehold(request: TaxRequest): Promise<TaxResult> {
  const { household, rule } = await prepare(request)
  return buildTaxResult(household, rule)
}

/** The declaration that a payment made today counts for. Its rules can still be those of the year before. */
export function paymentYearFor(filingYear: number, today = new Date()) {
  const payBefore = Math.max(today.getFullYear(), filingYear - 1)
  return { payBefore, filingYear: payBefore + 1, rulesYear: Math.min(payBefore + 1, Math.max(...SUPPORTED_TAX_YEARS)) }
}

/** Server only: the tax, the advantages not used yet and the filing guide, as far as `level` allows */
export async function calculateAnswer(
  { answers, request, isApproximate }: { answers: WizardAnswers; request: TaxRequest; isApproximate: boolean },
  level: AccessLevel,
): Promise<TaxAnswer & { origin: string }> {
  const { origin, household, rule } = await prepare(request)
  const { rulesYear, ...payment } = paymentYearFor(household.filingYear)
  const paymentRule =
    rulesYear === household.filingYear ? rule : createRuleBook((await fetchRules(rulesYear)).rules, REGION)
  return {
    origin,
    ...buildTaxAnswer({
      answers,
      input: household,
      rule,
      result: buildTaxResult(household, rule),
      paymentYear: { ...payment, rule: paymentRule },
      level,
      isApproximate,
    }),
  }
}
