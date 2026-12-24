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
