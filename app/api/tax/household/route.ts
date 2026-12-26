import { NextResponse } from "next/server"
import { UnknownMunicipalityError, calculateAnswer } from "@/lib/fiscal/belgium/household/calculate"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { UnsupportedFiscalYearError } from "@/lib/fiscal/belgium/household/rule-book"
import { getUnlockedYears, levelFor } from "@/lib/supabase/access"
import { readAnswers } from "@/lib/wizard/read-answers"

const error = (message: string, status: number) =>
  NextResponse.json({ ok: false, error: message }, { status })

/**
 * Body: { answers }. The answer depends on the account: what someone has no access to is left out here,
 * not hidden in the browser.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const answers = readAnswers(body?.answers)
  if (!answers) return error("Une des réponses n'est pas valable.", 400)
  const mapping = mapWizardAnswers(answers)
  if (mapping.status !== "ready") return error(mapping.message, 422)

  try {
    const unlockedYears = await getUnlockedYears()
    const { report, ...answer } = await calculateAnswer(
      { answers, request: mapping.request, isApproximate: mapping.approximate },
      levelFor(mapping.request.input.filingYear, unlockedYears),
    )
    return NextResponse.json({ ok: true, ...answer, report: { ...report, unlockedYears: unlockedYears ?? [] } }, { headers: { "Cache-Control": "private, no-store" } })
  } catch (e) {
    if (e instanceof UnknownMunicipalityError) return error("Cette commune n'est pas reconnue.", 400)
    if (e instanceof UnsupportedFiscalYearError) {
      return error("Cette année de déclaration n'est pas encore disponible.", 422)
    }
    console.error("Household tax failed", e)
    return error("Le calcul n'a pas pu être effectué.", 500)
  }
}
