import { generateDefaultSimulationName } from "@/lib/generateDefaultSimulationName"
import { wizardStore } from "@/lib/wizard-store"

let running: Promise<string> | null = null

async function send(): Promise<string> {
  const draft = wizardStore.getSnapshot()
  const { answers, editingSimulationId } = draft
  const res = await fetch("/api/simulations/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      simulation_id: editingSimulationId,
      // The name of an existing simulation is kept
      name: editingSimulationId ? null : generateDefaultSimulationName(answers.taxYear ?? undefined),
      wizard_answers: answers,
    }),
  })
  const data = await res.json()
  if (!res.ok || !data.simulation?.id) throw new Error(data.error ?? "Save failed")
  wizardStore.linkToSaved(draft, data.simulation.id)
  return data.simulation.id
}

/**
 * Saves the draft of the signed-in user and returns the id of the simulation. The server calculates
 * the tax again. Pages that ask at the same moment share one save, so no duplicate is created.
 */
export function saveDraft(): Promise<string> {
  running ??= send().finally(() => {
    running = null
  })
  return running
}

/** A new simulation whose result was already shown, for example to a visitor who then signed in */
export function isFinishedNewDraft(): boolean {
  const { editingSimulationId, resultSeen } = wizardStore.getSnapshot()
  return editingSimulationId === null && resultSeen && wizardStore.hasUnsavedChanges()
}
