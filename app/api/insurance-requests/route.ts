import { NextResponse } from "next/server"
import { parseRequest, type InsuranceRequest, type SavedInsuranceRequest } from "@/lib/insurance-request"
import { createClient } from "@/lib/supabase/server"

const TABLE = "insurance_requests"
const COLUMNS =
  "id, product, year, people, amount, has_contract, rhythm, wish, birth_date, name, contact_by, phone, email, call_time, created_at"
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

type Row = Omit<SavedInsuranceRequest, "hasContract" | "birthDate" | "contactBy" | "phone" | "callTime" | "createdAt"> & {
  contact_by: SavedInsuranceRequest["contactBy"]
  phone: string | null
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
  contactBy: row.contact_by,
  phone: row.phone ?? "",
  email: row.email,
  callTime: row.call_time,
  createdAt: row.created_at,
})

type Database = Awaited<ReturnType<typeof createClient>>

const findOpen = (supabase: Database, userId: string) =>
  supabase.from(TABLE).select(COLUMNS).eq("user_id", userId).in("status", OPEN).maybeSingle()

function add(supabase: Database, request: InsuranceRequest) {
  const { product, year, people, amount, hasContract, rhythm, wish, birthDate, name, contactBy, phone, email, callTime } = request
  return supabase
    .from(TABLE)
    .insert({
      product,
      year,
      people,
      amount,
      has_contract: hasContract,
      rhythm,
      wish,
      birth_date: birthDate,
      name,
      contact_by: contactBy,
      phone: phone || null,
      call_time: callTime,
      email,
    })
    .select(COLUMNS)
    .single()
}

/** Erases the open request when the partner does not have it yet, else keeps it as cancelled */
async function withdraw(supabase: Database, userId: string) {
  const erased = await supabase.from(TABLE).delete().eq("user_id", userId).eq("status", "new")
  if (erased.error) return erased.error
  const cancelled = await supabase
    .from(TABLE)
    .update({ status: "cancelled" })
    .eq("user_id", userId)
    .eq("status", "passed_on")
  return cancelled.error
}

/** The open request of the signed-in user, or null */
export async function GET() {
  const { supabase, user } = await getSession()
  if (!user) return failure("Non authentifié. Veuillez vous connecter.", 401)
  const { data, error } = await findOpen(supabase, user.id)
  if (error) {
    console.error("An insurance request could not be read", error.code)
    return failure("Votre demande n'a pas pu être chargée.", 500)
  }
  return answer(data && toRequest(data))
}

/** Body: the answers, sent after the person agreed to share them with the partner */
export async function POST(request: Request) {
  const { supabase, user } = await getSession()
  if (!user) return failure("Non authentifié. Veuillez vous connecter.", 401)
  const body = await request.json().catch(() => null)
  const parsed = parseRequest(body)
  if (!parsed || body.consent !== true) return failure("Votre demande n'est pas complète. Vérifiez vos réponses.", 400)

  const { data, error } = await add(supabase, parsed)
  if (error?.code === ALREADY_EXISTS) return failure("Vous avez déjà une demande en cours.", 409)
  if (error) {
    console.error("An insurance request could not be saved", error.code)
    return failure("Votre demande n'a pas été enregistrée. Veuillez réessayer.", 500)
  }
  return answer(toRequest(data))
}

/** Changes the open request: it makes place for a new one, so a partner who already has it hears about the change */
export async function PATCH(request: Request) {
  const { supabase, user } = await getSession()
  if (!user) return failure("Non authentifié. Veuillez vous connecter.", 401)
  const parsed = parseRequest(await request.json().catch(() => null))
  if (!parsed) return failure("Votre réponse n'est pas complète. Vérifiez-la.", 400)

  const current = await findOpen(supabase, user.id)
  if (!current.error && !current.data) return failure("Cette demande n'est plus en cours.", 404)
  const notSaved = "Votre modification n'a pas été enregistrée. Veuillez réessayer."
  const withdrawError = current.error ?? (await withdraw(supabase, user.id))
  if (withdrawError || !current.data) {
    console.error("An insurance request could not be replaced", withdrawError?.code)
    return failure(notSaved, 500)
  }
  const { data, error } = await add(supabase, parsed)
  if (error) {
    // The request as it was comes back, so nothing is lost
    const restored = await add(supabase, toRequest(current.data))
    console.error("A changed insurance request could not be saved", error.code, restored.error?.code)
    return failure(notSaved, 500)
  }
  return answer(toRequest(data))
}

/** Cancels the open request */
export async function DELETE() {
  const { supabase, user } = await getSession()
  if (!user) return failure("Non authentifié. Veuillez vous connecter.", 401)
  const error = await withdraw(supabase, user.id)
  if (error) {
    console.error("An insurance request could not be cancelled", error.code)
    return failure("Votre demande n'a pas été annulée. Veuillez réessayer.", 500)
  }
  return answer(null)
}
