import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

/** Opens a file of the signed-in user, through a link that works for one minute */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Non authentifié. Veuillez vous connecter." }, { status: 401 })

  const { id } = await params
  const { data: document } = await supabase
    .from("documents")
    .select("path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle()
  const { data: link } = document
    ? await supabase.storage.from("documents").createSignedUrl(document.path, 60)
    : { data: null }
  if (!link) return NextResponse.json({ error: "Fichier non trouvé." }, { status: 404 })

  const response = NextResponse.redirect(link.signedUrl)
  response.headers.set("Cache-Control", "private, no-store")
  return response
}
