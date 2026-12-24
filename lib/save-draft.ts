import { generateDefaultSimulationName } from "@/lib/generateDefaultSimulationName"
import { RequestError, requestJson } from "@/lib/request-json"
import { wizardStore } from "@/lib/wizard-store"

/** The simulation was saved from another tab or device after this one opened it */
export class SaveConflictError extends Error {}

let running: Promise<string> | null = null

async function send(name?: string): Promise<string> {
  const draft = wizardStore.getSnapshot()
  const { answers, editingSimulationId, savedAt } = draft
  let simulation: { id: string; updated_at: string }
  try {
    ;({ simulation } = await requestJson<{ simulation: typeof simulation }>("/api/simulations/save", "POST", {
      simulation_id: editingSimulationId,
      saved_at: savedAt,
      // Without a new name, an existing simulation keeps its own
      name: name || (editingSimulationId ? null : generateDefaultSimulationName(answers.taxYear ?? undefined)),
      wizard_answers: answers,
    }))
  } catch (e) {
    const status = e instanceof RequestError ? e.status : 0
    if (status === 409) throw new SaveConflictError((e as Error).message)
    // Deleted in the meantime: these answers become a new simulation instead of getting lost
    if (status === 404 && editingSimulationId) {
      wizardStore.detachFromSaved()
      return send(name)
    }
    throw e
  }
  wizardStore.linkToSaved(draft, { id: simulation.id, savedAt: simulation.updated_at })
  return simulation.id
}

/**
 * Saves the draft of the signed-in user and returns the id of the simulation. The server calculates
 * the tax again. Pages that ask at the same moment share one save, so no duplicate is created.
 * A save with a new name waits for the one that is running.
 */
export function saveDraft(name?: string): Promise<string> {
  if (running && !name) return running
  const previous = running?.catch(() => {}) ?? Promise.resolve()
  const save = previous
    .then(() => send(name))
    .finally(() => {
      if (running === save) running = null
    })
  running = save
  return save
}

/** Keeps the answers of this tab next to the version saved elsewhere */
export function saveDraftAsNew(): Promise<string> {
  wizardStore.detachFromSaved()
  return saveDraft()
}

/** A new simulation whose result was already shown, for example to a visitor who then signed in */
export function isFinishedNewDraft(): boolean {
  const { editingSimulationId, resultSeen } = wizardStore.getSnapshot()
  return editingSimulationId === null && resultSeen && wizardStore.hasUnsavedChanges()
}
