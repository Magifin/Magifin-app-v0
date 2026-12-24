// Lightweight tracking utility for Magifin analytics events
// Events are logged to console for now; can be extended to send to analytics service

export type TrackEvent =
  | "click_create_space"
  | "click_insurance_cta"
  | "wizard_step_clicked"
  | "wizard_pension_no_clicked"
  | "wizard_mortgage_insurance_no_clicked"
  | "wizard_completed"
  | "wizard_started"
  | "wizard_view_results_clicked"
  | "account_created"
  | "user_logged_in"
  | "user_signed_up"
  | "simulation_saved"

export function track(eventName: TrackEvent, payload?: Record<string, unknown>) {
  if (typeof window === "undefined") return

  // For now only visible to a developer. No answer of a person may go in the payload.
  console.debug("[track]", eventName, payload ?? {})

  // Future: Send to analytics service
  // Example: window.analytics?.track(eventName, payload)
}
