import { NextRequest, NextResponse } from "next/server"
import { readFilingProgress } from "@/lib/filing-progress"
import { createClient } from "@/lib/supabase/server"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { id } = await params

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

  const { data, error } = await supabase
    .from("simulations")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single()

  if (error || !data) {
    return NextResponse.json(
      { error: "Simulation non trouvée." },
      { status: 404 }
    )
  }

  return NextResponse.json({ simulation: data })
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { id } = await params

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

  const { error } = await supabase
    .from("simulations")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)

  if (error) {
    console.error("Error deleting simulation:", error)
    return NextResponse.json(
      { error: "Erreur lors de la suppression de la simulation." },
      { status: 500 }
    )
  }

  return NextResponse.json({ success: true })
}

/** How far someone is with the declaration, kept next to the answers. The answers themselves stay as they are. */
async function saveFilingProgress(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  id: string,
  value: unknown,
) {
  const filing = readFilingProgress(value)
  if (!filing) return NextResponse.json({ error: "Une des réponses n'est pas valable." }, { status: 400 })

  // The whole column is written, so only over the version that was read. A second try after a save in between.
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data: current } = await supabase
      .from("simulations")
      .select("wizard_answers, updated_at")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle()
    if (!current) return NextResponse.json({ error: "Simulation non trouvée." }, { status: 404 })

    const { data, error } = await supabase
      .from("simulations")
      // `updated_at` stays: it marks the version of the answers, and those do not change
      .update({ wizard_answers: { ...current.wizard_answers, filing } })
      .eq("id", id)
      .eq("user_id", userId)
      .eq("updated_at", current.updated_at)
      .select("id")
      .maybeSingle()
    if (error) {
      console.error("Error saving the filing progress:", error)
      return NextResponse.json({ error: "Erreur lors de l'enregistrement. Réessayez." }, { status: 500 })
    }
    if (data) return NextResponse.json({ success: true })
  }
  return NextResponse.json({ error: "Cette simulation vient d'être modifiée. Réessayez." }, { status: 409 })
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { id } = await params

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

  // Parse body
  let body: {
    name?: string
    description?: string | null
    filing?: unknown
  }

  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: "Corps de requête invalide." },
      { status: 400 }
    )
  }

  if (body?.filing !== undefined) return saveFilingProgress(supabase, user.id, id, body.filing)

  // Only these two: the answers and the tax are changed by the save route
  const changes: { name?: string; description?: string | null } = {}
  if (typeof body?.name === "string" && body.name.trim()) changes.name = body.name.trim().slice(0, 120)
  if (typeof body?.description === "string") changes.description = body.description.slice(0, 1000)
  if (body?.description === null) changes.description = null
  if (Object.keys(changes).length === 0) {
    return NextResponse.json({ error: "Rien à modifier." }, { status: 400 })
  }

  const { data, error } = await supabase
    .from("simulations")
    // `updated_at` stays: it marks the version of the answers, and a new name does not change those
    .update(changes)
    .eq("id", id)
    .eq("user_id", user.id)
    .select()
    .single()

  if (error) {
    console.error("Error updating simulation:", error)
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour de la simulation." },
      { status: 500 }
    )
  }

  return NextResponse.json({ simulation: data })
}
