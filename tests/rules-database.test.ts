import { afterEach, expect, it, vi } from "vitest"
import { fetchRules } from "@/lib/fiscal/belgium/household/rules-database"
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
