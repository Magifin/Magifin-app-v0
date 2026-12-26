import { describe, expect, it } from "vitest"
import { buildOffersUrl, describeUnlocked } from "@/lib/offers"
import { levelFor } from "@/lib/supabase/access"

describe("access per declaration", () => {
  it("opens only the years that were paid", () => {
    expect(levelFor(2026, null)).toBe("visitor")
    expect(levelFor(2026, [])).toBe("free")
    expect(levelFor(2026, [2026])).toBe("paid")
    expect(levelFor(2027, [2026])).toBe("free")
  })

  it("says what stays unlocked", () => {
    expect(describeUnlocked([2026])).toBe("Votre déclaration 2026 reste débloquée.")
    expect(describeUnlocked([2025, 2026])).toBe("Vos déclarations 2025 et 2026 restent débloquées.")
  })

  it("takes the declaration, the tab and the choice to the offers", () => {
    expect(buildOffersUrl()).toBe("/offres")
    expect(buildOffersUrl({ simulationId: "a", tab: undefined, taxYear: 2027, offer: "year" })).toBe(
      "/offres?simulationId=a&taxYear=2027&offer=year",
    )
  })
})
