import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET() {
  const supabase = await createClient()

  // Check authentication
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.json(
      { error: "Non authentifié. Veuillez vous connecter." },
      { status: 401 }
    )
  }

  // One small question per year. Reading every simulation would hide years: a reply has a maximum size.
  const years: number[] = []
  for (;;) {
    let query = supabase
      .from("simulations")
      .select("tax_year")
      .eq("user_id", user.id)
      .order("tax_year", { ascending: false })
      .limit(1)
    if (years.length > 0) query = query.lt("tax_year", years[years.length - 1])
    const { data, error } = await query
    if (error) {
      console.error("Error fetching years:", error)
      return NextResponse.json(
        { error: "Erreur lors de la récupération des années." },
        { status: 500 }
      )
    }
    if (data.length === 0) break
    years.push(data[0].tax_year)
  }

  return NextResponse.json({ years })
}
