import { describe, expect, it } from "vitest"
import { NOT_COVERED_YET, PEOPLE, REGIONS } from "@/lib/coverage"
import { mapWizardAnswers } from "@/lib/fiscal/belgium/household/from-wizard"
import { type Region, type Status, withDefaultAnswers, type WizardAnswers } from "@/lib/wizard-store"

const isCalculated = (changes: Partial<WizardAnswers>) =>
  mapWizardAnswers(
    withDefaultAnswers({ taxYear: 2026, region: "Wallonie", municipality: "63035", status: "Salarie", ...changes }),
  ).status !== "unsupported"

// Opening a region or a group of people changes the tax engine and lib/coverage.ts together
describe("what the site says about who can use Magifin", () => {
  it.each(Object.entries(REGIONS))("%s", (region, { isCovered }) =>
    expect(isCalculated({ region: region as Region })).toBe(isCovered),
  )
  it.each(Object.entries(PEOPLE))("%s", (status, { isCovered }) =>
    expect(isCalculated({ status: status as Status })).toBe(isCovered),
  )
  it("names what is not available yet", () =>
    expect(NOT_COVERED_YET).toBe(
      "Le calcul n'est pas encore disponible à Bruxelles et en Flandre, ni pour les étudiants.",
    ))
})
