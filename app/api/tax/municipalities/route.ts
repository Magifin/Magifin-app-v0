import { NextResponse } from "next/server"
import { UnsupportedFiscalYearError } from "@/lib/fiscal/belgium/household/rule-book"
import { fetchMunicipalities } from "@/lib/fiscal/belgium/household/rules-database"

/** /api/tax/municipalities?year=2027 */
export async function GET(request: Request) {
  const year = Number(new URL(request.url).searchParams.get("year"))
  try {
    return NextResponse.json({ ok: true, municipalities: await fetchMunicipalities(year) })
  } catch (e) {
    const unsupported = e instanceof UnsupportedFiscalYearError
    if (!unsupported) console.error("Municipalities failed", e)
    return NextResponse.json(
      { ok: false, error: "La liste des communes n'est pas disponible." },
      { status: unsupported ? 422 : 500 },
    )
  }
}
