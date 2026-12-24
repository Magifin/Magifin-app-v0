import { NextResponse } from "next/server"
import { buildTaxResult } from "@/lib/fiscal/belgium/household/result"
import { UnsupportedFiscalYearError, createRuleBook } from "@/lib/fiscal/belgium/household/rule-book"
import { fetchMunicipalities, fetchRules } from "@/lib/fiscal/belgium/household/rules-database"
import type { HouseholdInput } from "@/lib/fiscal/belgium/household/types"

const error = (message: string, status: number) =>
  NextResponse.json({ ok: false, error: message }, { status })

/** Every number must be a real, positive amount. Text or NaN would give a wrong tax without an error. */
function hasOnlyValidNumbers(value: unknown): boolean {
  if (value === null || value === undefined || typeof value === "boolean") return true
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 && value < 1e9
  if (typeof value === "object") return Object.values(value).every(hasOnlyValidNumbers)
  return false
}

/** Body: { municipality: "92094", input: household without the municipal rate } */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const input = body?.input as Omit<HouseholdInput, "municipalRate"> | undefined
  const people = input?.people
  if (
    !input ||
    !Number.isInteger(input.filingYear) ||
    !Array.isArray(people) ||
    people.length < 1 ||
    people.length > 2 ||
    !people.every((p) => Number.isFinite(p?.salary)) ||
    typeof body.municipality !== "string"
  ) {
    return error("Demande incomplète : année, commune ou revenus manquants.", 400)
  }
  if (!hasOnlyValidNumbers(input)) {
    return error("Un des montants n'est pas valable.", 400)
  }

  try {
    const [{ rules, origin }, municipalities] = await Promise.all([
      fetchRules(input.filingYear),
      fetchMunicipalities(input.filingYear),
    ])
    const municipality = municipalities.find((m) => m.ins_code === body.municipality)
    if (!municipality) return error("Cette commune n'est pas reconnue.", 400)
    const result = buildTaxResult(
      { ...input, municipalRate: municipality.rate },
      createRuleBook(rules, "wallonia"),
    )
    return NextResponse.json({ ok: true, origin, result })
  } catch (e) {
    if (e instanceof UnsupportedFiscalYearError) {
      return error("Cette année de déclaration n'est pas encore disponible.", 422)
    }
    console.error("Household tax failed", e)
    return error("Le calcul n'a pas pu être effectué.", 500)
  }
}
