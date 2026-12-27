import type { WizardAnswers } from "@/lib/wizard/answers"

/**
 * The invented family of the home page. A test recalculates these amounts with the tax engine,
 * so the page can never show a result that Magifin would not give.
 */
export const EXAMPLE_ANSWERS: Partial<WizardAnswers> = {
  taxYear: 2026,
  region: "Wallonie",
  municipality: "63035",
  status: "Salarie",
  householdSituation: "CoupleDeuxRevenus",
  children: 2,
  annualGrossIncome: 45_000,
  taxesAlreadyPaid: 12_000,
  you: { socialContributionWithheld: 400 },
  partner: { salary: 30_000, taxWithheld: 5_200, socialContributionWithheld: 200 },
}

export const EXAMPLE_CHILDCARE: Partial<WizardAnswers> = { childcare: "Oui", childcareCost: 1_500, childcareDays: 190 }
export const EXAMPLE_DONATIONS: Partial<WizardAnswers> = { donations: 200 }

export const EXAMPLE = {
  taxYear: 2026,
  before: 2141.57,
  childcare: 729,
  donations: 64.8,
  after: 2935.37,
}
