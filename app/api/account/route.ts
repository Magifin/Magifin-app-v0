import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

const failure = (error: string, status: number) => NextResponse.json({ error }, { status })
const FILES_PER_CALL = 100

type Database = Awaited<ReturnType<typeof createClient>>

/** Erases every file of the account. False when some are still there. */
async function eraseFiles(supabase: Database, userId: string): Promise<boolean> {
  const files = supabase.storage.from("documents")
  // An account holds 100 files at most. The second turn is for a file added in the meantime.
  for (let turn = 0; turn < 3; turn++) {
    const { data, error } = await files.list(userId, { limit: FILES_PER_CALL })
    if (error) return false
    if (!data.length) return true
    const removed = await files.remove(data.map(({ name }) => `${userId}/${name}`))
    if (removed.error) return false
  }
  return false
}

/** Erases the account of the signed-in user and everything in it. Body: the password, typed again. */
export async function DELETE(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user?.email) return failure("Non authentifié. Veuillez vous connecter.", 401)

  const password = (await request.json().catch(() => null))?.password
  if (typeof password !== "string" || !password) return failure("Écrivez votre mot de passe.", 400)
  const signIn = await supabase.auth.signInWithPassword({ email: user.email, password })
  if (signIn.error || signIn.data.user.id !== user.id) {
    return signIn.error?.code === "invalid_credentials"
      ? failure("Ce mot de passe n'est pas le bon.", 400)
      : failure("Votre mot de passe n'a pas pu être vérifié. Attendez une minute, puis réessayez.", 503)
  }

  // Asked first: the files only go when the database is ready to erase the account too
  let result = await supabase.rpc("delete_own_account")
  if (result.data === "files_left" && (await eraseFiles(supabase, user.id))) {
    result = await supabase.rpc("delete_own_account")
  }
  if (result.data !== "deleted") {
    console.error("An account could not be deleted", result.error?.code ?? result.data)
    return failure("Votre compte n'a pas été supprimé. Veuillez réessayer.", 500)
  }
  // The account is gone, so this only takes the session out of the browser
  await supabase.auth.signOut({ scope: "local" })
  return NextResponse.json({ deleted: true }, { headers: { "Cache-Control": "private, no-store" } })
}
