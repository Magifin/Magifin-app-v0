import { NextResponse } from "next/server"
import { getUnlockedYears } from "@/lib/supabase/access"

/** The declarations this account has unlocked, to show the right limits. The limits themselves are not checked here. */
export async function GET() {
  const unlockedYears = await getUnlockedYears()
  if (!unlockedYears) return NextResponse.json({ error: "Non authentifié. Veuillez vous connecter." }, { status: 401 })
  return NextResponse.json({ unlockedYears }, { headers: { "Cache-Control": "private, no-store" } })
}
