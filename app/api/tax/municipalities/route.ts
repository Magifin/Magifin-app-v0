import { NextResponse } from "next/server"
import { fetchMunicipalities } from "@/lib/fiscal/belgium/household/rules-database"

/** /api/tax/municipalities?year=2027 */
export async function GET(request: Request) {
  const year = Number(new URL(request.url).searchParams.get("year"))
  if (!Number.isInteger(year)) {
    return NextResponse.json({ ok: false, error: "Année manquante." }, { status: 400 })
  }
  try {
    return NextResponse.json({ ok: true, municipalities: await fetchMunicipalities(year) })
  } catch (e) {
    console.error("Municipalities failed", e)
    return NextResponse.json({ ok: false, error: "La liste des communes n'est pas disponible." }, { status: 500 })
  }
}
