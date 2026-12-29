import { NextResponse } from "next/server"
import { UnknownMunicipalityError, calculateHousehold } from "@/lib/fiscal/belgium/household/calculate"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { UnsupportedFiscalYearError } from "@/lib/fiscal/belgium/household/rule-book"
import type { FilingProgress } from "@/lib/filing-progress"
import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { createClient } from "@/lib/supabase/server"
import { readAnswers } from "@/lib/wizard/read-answers"

const error = (message: string, status: number) => NextResponse.json({ error: message }, { status })

const readText = (value: unknown, max: number) =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null

/**
 * Body: { simulation_id, saved_at, name, description, wizard_answers }. Creates a simulation without
 * an id. `saved_at` is the version the changes start from: a newer one is never overwritten.
 * The tax is calculated here: a result sent by the browser is never saved.
 */
export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return error("Non authentifié. Veuillez vous connecter.", 401)

  const body = await request.json().catch(() => null)
  const answers = readAnswers(body?.wizard_answers)
  if (!answers) return error("Une des réponses n'est pas valable.", 400)
  const mapping = mapWizardAnswers(answers)
  if (mapping.status !== "ready") return error(mapping.message, 422)

  let taxResult: TaxResult
  try {
    taxResult = await calculateHousehold(mapping.request)
  } catch (e) {
    if (e instanceof UnknownMunicipalityError) return error("Cette commune n'est pas reconnue.", 400)
    if (e instanceof UnsupportedFiscalYearError) {
      return error("Cette année de déclaration n'est pas encore disponible.", 422)
    }
    console.error("Tax of a saved simulation failed", e)
    return error("Le calcul n'a pas pu être effectué.", 500)
  }

  const name = readText(body.name, 120)
  const saved = {
    tax_year: mapping.request.input.filingYear,
    wizard_answers: answers,
    tax_result: taxResult,
  }

  if (body.simulation_id) {
    const id = String(body.simulation_id)
    const savedAt = body.saved_at ?? null
    if (savedAt !== null && (typeof savedAt !== "string" || Number.isNaN(Date.parse(savedAt)))) {
      return error("La version de la simulation n'est pas valable.", 400)
    }
    // How far they are with the declaration stays, but the new answers have to be read again
    const { data: current } = await supabase
      .from("simulations")
      .select("wizard_answers")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle()
    const filing: FilingProgress | undefined = current?.wizard_answers?.filing
    let update = supabase
      .from("simulations")
      .update({
        ...saved,
        ...(filing && { wizard_answers: { ...answers, filing: { ...filing, isChecked: false } } }),
        ...(name && { name }),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("user_id", user.id)
    if (savedAt) update = update.eq("updated_at", savedAt)
    const { data, error: failure } = await update.select().maybeSingle()
    if (failure) {
      console.error("Error updating simulation:", failure)
      return error("Erreur lors de la mise à jour de la simulation.", 500)
    }
    if (data) return NextResponse.json({ simulation: data })

    // Nothing was changed: the simulation is gone, or it was saved elsewhere in the meantime
    const { count } = await supabase
      .from("simulations")
      .select("id", { count: "exact", head: true })
      .eq("id", id)
      .eq("user_id", user.id)
    return count
      ? error("Cette simulation a été modifiée ailleurs. Rien n'a été écrasé.", 409)
      : error("Simulation non trouvée.", 404)
  }

  const { data, error: failure } = await supabase
    .from("simulations")
    .insert({
      ...saved,
      user_id: user.id,
      name: name ?? "Ma simulation",
      description: readText(body.description, 1000),
    })
    .select()
    .single()
  if (failure) {
    console.error("Error saving simulation:", failure)
    return error("Erreur lors de l'enregistrement de la simulation.", 500)
  }
  return NextResponse.json({ simulation: data }, { status: 201 })
}
