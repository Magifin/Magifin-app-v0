import type { AccessLevel } from "@/lib/fiscal/belgium/report-types"
import { createClient } from "@/lib/supabase/server"

/**
 * Server only: what the signed-in person may see for one declaration year. The table is written by
 * Magifin alone, so nobody can give themselves access. When in doubt, the answer is the free account.
 */
export async function getAccessLevel(filingYear: number): Promise<AccessLevel> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return "visitor"
  const { data, error } = await supabase
    .from("declaration_access")
    .select("filing_year")
    .eq("user_id", user.id)
    .eq("filing_year", filingYear)
    .maybeSingle()
  if (error) console.error("Access to a declaration could not be read", error)
  return data ? "paid" : "free"
}
