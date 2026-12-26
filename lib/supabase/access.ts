import type { AccessLevel } from "@/lib/fiscal/belgium/report-types"
import { createClient } from "@/lib/supabase/server"

/**
 * Server only: the declaration years this person has unlocked. Null for a visitor. The table is written
 * by Magifin alone, so nobody can give themselves access. When in doubt, nothing is unlocked.
 */
export async function getUnlockedYears(): Promise<number[] | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null
  const { data, error } = await supabase.from("declaration_access").select("filing_year").eq("user_id", user.id)
  if (error) console.error("Access to a declaration could not be read", error)
  return (data ?? []).map((row) => Number(row.filing_year)).sort()
}

/** What someone with these unlocked years may see for one declaration */
export function levelFor(filingYear: number, unlockedYears: number[] | null): AccessLevel {
  if (!unlockedYears) return "visitor"
  return unlockedYears.includes(filingYear) ? "paid" : "free"
}
