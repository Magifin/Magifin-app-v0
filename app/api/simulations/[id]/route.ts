import { NextRequest, NextResponse } from "next/server"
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
  }

  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: "Corps de requête invalide." },
      { status: 400 }
    )
  }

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
