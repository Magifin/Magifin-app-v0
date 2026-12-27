import { RequestError, requestJson } from "@/lib/request-json"
import type { Simulation } from "@/lib/supabase/types"
import { wizardStore } from "@/lib/wizard-store"
import { withDefaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"

/** Changes and saves the answers of a simulation outside the questionnaire, which continues from the new version */
export async function changeSimulation(
  { id, tax_year, updated_at, wizard_answers }: Simulation,
  change: (answers: WizardAnswers) => WizardAnswers,
): Promise<Simulation> {
  try {
    const { simulation } = await requestJson<{ simulation: Simulation }>("/api/simulations/save", "POST", {
      simulation_id: id,
      saved_at: updated_at,
      wizard_answers: { ...change(withDefaultAnswers(wizard_answers)), taxYear: tax_year },
    })
    wizardStore.followSaved({ id, savedAt: simulation.updated_at, answers: simulation.wizard_answers })
    return simulation
  } catch (e) {
    const isConflict = e instanceof RequestError && e.status === 409
    throw isConflict ? new Error(`${e.message} Rechargez la page.`) : e
  }
}
