import { afterEach, expect, it, vi } from "vitest"
import { fetchMunicipalities, fetchRules } from "@/lib/fiscal/belgium/household/rules-database"
import { fiscalRules } from "@/lib/fiscal/belgium/household/rule-book"

afterEach(() => vi.unstubAllGlobals())

it("adds rules that an older answer of the database does not have yet", async () => {
  const [first, ...others] = fiscalRules(2027)
  const { id, ...rule } = first
  const rows = [{ ...rule, rule_id: id, value: "1" }]
  vi.stubGlobal("fetch", async () => Response.json(rows))
  const { rules, origin } = await fetchRules(2027)
  expect(origin).toBe("database")
  expect(rules).toHaveLength(others.length + 1)
  expect(rules.find((r) => r.id === id)?.value).toBe(1)
})

it("knows the municipal rates of 2025 without the database", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  vi.stubGlobal("fetch", async () => new Response(null, { status: 500 }))
  const rate = async (year: number) => (await fetchMunicipalities(year)).find((m) => m.name === "Huy")?.rate
  expect(await rate(2025)).toBe(0.08)
  expect(await rate(2026)).toBe(0.088)
})
