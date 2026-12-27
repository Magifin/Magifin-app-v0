import { addDocument, findSameDocument, listDocuments } from "@/lib/documents"
import { generateDefaultSimulationName } from "@/lib/generateDefaultSimulationName"
import { RequestError, requestJson } from "@/lib/request-json"
import { listWaitingFiles, removeWaitingFile } from "@/lib/waiting-files"
import { wizardStore } from "@/lib/wizard-store"

/** The simulation was saved from another tab or device after this one opened it */
export class SaveConflictError extends Error {}

let running: Promise<string> | null = null

/**
 * Documents that were added before there was an account go to the private space first, so that the answers
 * point to them. When that fails, the answers are saved anyway and the document waits for the next time.
 */
async function moveWaitingFiles() {
  const used = Object.values(wizardStore.getSnapshot().answers.keptDocuments).flat()
  const waiting = (await listWaitingFiles()).filter(({ id }) => used.includes(id))
  if (!waiting.length) return
  try {
    const documents = await listDocuments()
    for (const { id, file, category, year } of waiting) {
      const kept = findSameDocument(documents, file, category, year) ?? (await addDocument(file, category, year))
      wizardStore.replaceDocument(id, kept.id)
      await removeWaitingFile(id)
    }
  } catch {
    // Offline, or no room left
  }
}

async function send(name?: string): Promise<string> {
  await moveWaitingFiles()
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

/**
 * Looks up the saved version of the simulation that is open here. `changedElsewhere` is true when
 * another tab or device saved it after it was opened. Null for a simulation that was never saved.
 */
export async function checkSaved(): Promise<{ name: string; changedElsewhere: boolean } | null> {
  await running?.catch(() => {})
  const { editingSimulationId: id, savedAt } = wizardStore.getSnapshot()
  if (!id) return null
  const { simulation } = await requestJson<{ simulation: { name: string; updated_at: string } }>(
    `/api/simulations/${id}`,
  )
  // This tab may have saved, or opened something else, while the server was answering
  const now = wizardStore.getSnapshot()
  const isSameVersion = !running && now.editingSimulationId === id && now.savedAt === savedAt
  return {
    name: simulation.name,
    changedElsewhere: isSameVersion && savedAt !== null && simulation.updated_at !== savedAt,
  }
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
