import { NextResponse } from "next/server"
import { UnsupportedFiscalYearError } from "@/lib/fiscal/belgium/household/rule-book"
import { fetchRules } from "@/lib/fiscal/belgium/household/rules-database"

/** Amounts shown next to the questions: /api/tax/rules?year=2027 */
export async function GET(request: Request) {
  const year = Number(new URL(request.url).searchParams.get("year"))
  try {
    const { rules, origin } = await fetchRules(year)
    const values = Object.fromEntries(
      rules.filter((r) => r.region === "all" || r.region === "wallonia").map((r) => [r.id, r.value]),
    )
    return NextResponse.json({ ok: true, origin, rules: values })
  } catch (e) {
    const unsupported = e instanceof UnsupportedFiscalYearError
    if (!unsupported) console.error("Fiscal rules failed", e)
    return NextResponse.json({ ok: false }, { status: unsupported ? 422 : 500 })
  }
}
