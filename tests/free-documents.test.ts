import { beforeEach, describe, expect, it, vi } from "vitest"
import { POST } from "@/app/api/certificate/route"
import { maxDocuments } from "@/lib/documents"
import { getUnlockedYears } from "@/lib/supabase/access"

vi.mock("@/lib/supabase/access", async (original) => ({
  ...(await original<typeof import("@/lib/supabase/access")>()),
  getUnlockedYears: vi.fn(),
}))

const send = async (body: object) => {
  const response = await POST(new Request("http://x/api/certificate", { method: "POST", body: JSON.stringify(body) }))
  return { status: response.status, data: await response.json() }
}
const salary = {
  kind: 10,
  year: 2025,
  filingYear: 2026,
  rows: [{ amount: 45_000, left: 250, right: null, isSure: true }],
}

describe("what a free account can do with documents", () => {
  beforeEach(() => vi.mocked(getUnlockedYears).mockReset())

  it("keeps 2 files, and more once a declaration is unlocked", () => {
    expect(maxDocuments([])).toBe(2)
    expect(maxDocuments([2026])).toBe(100)
  })

  it("never sends the amounts of a certificate without the unlocked declaration", async () => {
    for (const years of [null, [], [2027]]) {
      vi.mocked(getUnlockedYears).mockResolvedValue(years)
      const { status, data } = await send(salary)
      expect(status).toBe(200)
      expect(data).toEqual({ isLocked: true, name: "Fiche de salaire 281.10", year: 2025, mainId: "salary" })
    }
  })

  it("sends them for the unlocked declaration", async () => {
    vi.mocked(getUnlockedYears).mockResolvedValue([2026])
    const { data } = await send(salary)
    expect(data.amounts).toContainEqual(expect.objectContaining({ id: "salary", value: 45_000 }))
  })

  it("needs to know which declaration it is for", async () => {
    vi.mocked(getUnlockedYears).mockResolvedValue([2026])
    expect((await send({ ...salary, filingYear: undefined })).status).toBe(400)
  })
})
