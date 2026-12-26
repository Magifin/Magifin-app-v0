/**
 * Opens the wizard at one question: of a saved simulation, or of the draft in this browser.
 * The answers themselves never go in the address, because addresses end up in history and logs.
 */
export function buildResumeUrl(stepId?: string, simulationId?: string): string {
  const params = new URLSearchParams()
  if (stepId) params.set("step", stepId)
  if (simulationId) params.set("simulationId", simulationId)
  return `/wizard?${params}`
}

export type FolderTab = "resume" | "avantages" | "documents" | "remplir" | "calcul"

/** The folder of a saved simulation, at one of its tabs */
export function buildFolderUrl(simulationId: string, tab?: FolderTab): string {
  return `/dashboard/simulations/${encodeURIComponent(simulationId)}${tab ? `?tab=${tab}` : ""}`
}

/** Adds a tax return to a saved simulation, or to the draft in this browser */
export function buildImportUrl(simulationId?: string): string {
  return simulationId ? `/import?simulationId=${encodeURIComponent(simulationId)}` : "/import?current=true"
}
