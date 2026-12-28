/**
 * Opens the wizard at one question: of a saved simulation, or of the draft in this browser.
 * `returnTab` is the tab of the folder to come back to afterwards.
 * `topicId` is the card to open, on a page with cards to choose from.
 * The answers themselves never go in the address, because addresses end up in history and logs.
 */
export function buildResumeUrl(stepId?: string, simulationId?: string, returnTab?: FolderTab, topicId?: string): string {
  const params = new URLSearchParams()
  if (stepId) params.set("step", stepId)
  if (simulationId) params.set("simulationId", simulationId)
  if (returnTab) params.set("retour", returnTab)
  if (topicId) params.set("carte", topicId)
  return `/wizard?${params}`
}

/** A new simulation, with the year of the declaration already chosen when it is known */
export const buildNewUrl = (taxYear?: number) => `/wizard?new=true${taxYear ? `&annee=${taxYear}` : ""}`

/** The list of simulations, at one year */
export const buildSimulationsUrl = (taxYear: number) => `/dashboard/simulations?annee=${taxYear}`

const FOLDER_TABS = ["resume", "avantages", "documents", "remplir", "calcul"] as const
export type FolderTab = (typeof FOLDER_TABS)[number]

/** The tab named in an address, if it exists */
export const readFolderTab = (value: unknown) => FOLDER_TABS.find((tab) => tab === value)

/** The folder of a saved simulation, at one of its tabs */
export function buildFolderUrl(simulationId: string, tab?: FolderTab): string {
  return `/dashboard/simulations/${encodeURIComponent(simulationId)}${tab ? `?tab=${tab}` : ""}`
}

const IMPORT_ORIGINS = ["dashboard", "documents", "folder", "folderDocuments", "wizard", "results"] as const
/** The page that opened the import, to go back to. Without it, that is the questionnaire. */
export type ImportOrigin = (typeof IMPORT_ORIGINS)[number]
export const readImportOrigin = (value: unknown) => IMPORT_ORIGINS.find((origin) => origin === value)

/** Adds a tax return to a saved simulation, or to the draft in this browser */
export function buildImportUrl(simulationId?: string, from?: ImportOrigin): string {
  const params = new URLSearchParams(simulationId ? { simulationId } : { current: "true" })
  if (from) params.set("from", from)
  return `/import?${params}`
}
