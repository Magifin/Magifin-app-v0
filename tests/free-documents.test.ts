import { describe, expect, it } from "vitest"
import { POST } from "@/app/api/certificate/route"
import { maxDocuments } from "@/lib/documents"

describe("what a free account can do with documents", () => {
  it("keeps 10 files, and more once a declaration is unlocked", () => {
    expect(maxDocuments([])).toBe(10)
    expect(maxDocuments([2026])).toBe(100)
  })

  it("reads a tax certificate without an unlocked declaration", async () => {
    const body = { kind: 10, year: 2025, rows: [{ amount: 45_000, left: 250, right: null, isSure: true }] }
    const response = await POST(new Request("http://x/api/certificate", { method: "POST", body: JSON.stringify(body) }))
    expect((await response.json()).amounts).toContainEqual(expect.objectContaining({ id: "salary", value: 45_000 }))
  })
})
