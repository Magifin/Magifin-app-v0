import { addDocument, findSameDocument, listDocuments } from "@/lib/documents"
import { listWaitingFiles, removeWaitingFile } from "@/lib/waiting-files"
import { wizardStore } from "@/lib/wizard-store"

let running: Promise<void> | null = null

async function move() {
  const used = Object.values(wizardStore.getSnapshot().answers.keptDocuments).flat()
  const waiting = (await listWaitingFiles()).filter(({ id }) => used.includes(id))
  if (!waiting.length) return
  // Saved answers already point to the waiting file, so it goes to the account under its own id
  const isSaved = !wizardStore.hasUnsavedChanges()
  const documents = isSaved ? [] : await listDocuments().catch(() => [])
  for (const { id, file, category, year } of waiting) {
    try {
      const same = findSameDocument(documents, file, category, year)
      if (same) wizardStore.replaceDocument(id, same.id)
      else await addDocument(file, category, year, id)
      await removeWaitingFile(id)
    } catch (e) {
      // Offline, or no room left: it waits for the next time
      console.error("Document not moved to the account", e)
    }
  }
}

/**
 * Brings the documents that a visitor added to their new account. Runs before the first save, and again each
 * time their documents are shown, so that one failure does not lose a file.
 */
export function moveWaitingFiles(): Promise<void> {
  running ??= move().finally(() => {
    running = null
  })
  return running
}
