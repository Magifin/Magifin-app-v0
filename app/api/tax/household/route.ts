import { NextResponse } from "next/server"
import { computeHouseholdTax } from "@/lib/fiscal/belgium/household/compute"
import { fetchMunicipalRate, fetchRuleBook } from "@/lib/fiscal/belgium/household/rules-database"
import type { HouseholdInput } from "@/lib/fiscal/belgium/household/types"
import { UnsupportedFiscalYearError } from "@/lib/fiscal/belgium/rules/year-rules"

const error = (message: string, status: number) =>
  NextResponse.json({ ok: false, error: message }, { status })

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
    !/^\d{5}$/.test(body.municipality ?? "")
  ) {
    return error("Demande incomplète : année, commune ou revenus manquants.", 400)
  }

  try {
    const [rules, municipalRate] = await Promise.all([
      fetchRuleBook(input.filingYear),
      fetchMunicipalRate(input.filingYear, body.municipality),
    ])
    const result = computeHouseholdTax({ ...input, municipalRate }, rules)
    return NextResponse.json({ ok: true, result })
  } catch (e) {
    if (e instanceof UnsupportedFiscalYearError) {
      return error("Cette année de déclaration n'est pas encore disponible.", 422)
    }
    console.error("Household tax failed", e)
    return error("Le calcul n'a pas pu être effectué.", 500)
  }
}
