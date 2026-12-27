import { NextResponse } from "next/server"
import { parseRequest, type SavedInsuranceRequest } from "@/lib/insurance-request"
import { createClient } from "@/lib/supabase/server"

const TABLE = "insurance_requests"
const COLUMNS =
  "id, product, year, people, amount, has_contract, rhythm, wish, birth_date, name, phone, email, call_time, created_at"
const OPEN = ["new", "passed_on"]
/** Postgres: this person already has an open request */
const ALREADY_EXISTS = "23505"

const failure = (error: string, status: number) => NextResponse.json({ error }, { status })
const answer = (request: SavedInsuranceRequest | null) =>
  NextResponse.json({ request }, { headers: { "Cache-Control": "private, no-store" } })

async function getSession() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return { supabase, user }
}

type Row = Omit<SavedInsuranceRequest, "hasContract" | "birthDate" | "callTime" | "createdAt"> & {
  has_contract: SavedInsuranceRequest["hasContract"]
  birth_date: SavedInsuranceRequest["birthDate"]
  call_time: SavedInsuranceRequest["callTime"]
  created_at: SavedInsuranceRequest["createdAt"]
}

const toRequest = (row: Row): SavedInsuranceRequest => ({
  id: row.id,
  product: row.product,
  year: row.year,
  people: row.people,
  amount: row.amount === null ? null : Number(row.amount),
  hasContract: row.has_contract,
  rhythm: row.rhythm,
  wish: row.wish,
  birthDate: row.birth_date,
  name: row.name,
  phone: row.phone,
  email: row.email,
  callTime: row.call_time,
  createdAt: row.created_at,
})

/** The open request of the signed-in user, or null */
export async function GET() {
  const { supabase, user } = await getSession()
  if (!user) return failure("Non authentifié. Veuillez vous connecter.", 401)
  const { data, error } = await supabase
    .from(TABLE)
    .select(COLUMNS)
    .eq("user_id", user.id)
    .in("status", OPEN)
    .maybeSingle()
  if (error) {
    console.error("An insurance request could not be read", error.code)
    return failure("Votre demande n'a pas pu être chargée.", 500)
  }
  return answer(data && toRequest(data))
}

/** Body: the answers, sent after the person agreed to share them with the partner */
export async function POST(request: Request) {
  const { supabase, user } = await getSession()
  if (!user?.email) return failure("Non authentifié. Veuillez vous connecter.", 401)
  const body = await request.json().catch(() => null)
  const parsed = parseRequest(body)
  if (!parsed || body.consent !== true) return failure("Votre demande n'est pas complète. Vérifiez vos réponses.", 400)

  const { hasContract, birthDate, callTime, ...same } = parsed
  const { data, error } = await supabase
    .from(TABLE)
    .insert({ ...same, has_contract: hasContract, birth_date: birthDate, call_time: callTime, email: user.email })
    .select(COLUMNS)
    .single()
  if (error?.code === ALREADY_EXISTS) return failure("Vous avez déjà une demande en cours.", 409)
  if (error) {
    console.error("An insurance request could not be saved", error.code)
    return failure("Votre demande n'a pas été enregistrée. Veuillez réessayer.", 500)
  }
  return answer(toRequest(data))
}

/** Cancels the open request: erased when the partner does not have it yet, else kept as cancelled */
export async function DELETE() {
  const { supabase, user } = await getSession()
  if (!user) return failure("Non authentifié. Veuillez vous connecter.", 401)
  const erased = await supabase.from(TABLE).delete().eq("user_id", user.id).eq("status", "new")
  const cancelled = await supabase
    .from(TABLE)
    .update({ status: "cancelled" })
    .eq("user_id", user.id)
    .eq("status", "passed_on")
  const error = erased.error ?? cancelled.error
  if (error) {
    console.error("An insurance request could not be cancelled", error.code)
    return failure("Votre demande n'a pas été annulée. Veuillez réessayer.", 500)
  }
  return answer(null)
}
