import { describe, expect, it } from "vitest"
import { secondsToWait } from "@/lib/rate-limit"

const send = (times: number, visitor: string, method: string, path: string, now = 0) =>
  Array.from({ length: times }, () => secondsToWait(visitor, method, path, now)).at(-1)

describe("requests of one visitor", () => {
  it("lets a person work, then stops a script and says when to come back", () => {
    expect(send(300, "a", "POST", "/api/tax/household")).toBe(0)
    expect(send(1, "a", "POST", "/api/tax/household", 20_000)).toBe(40)
    expect(send(1, "a", "POST", "/api/tax/household", 60_000)).toBe(0)
  })

  it("counts each visitor apart", () => {
    send(301, "b", "GET", "/api/tax/rules")
    expect(send(1, "c", "GET", "/api/tax/rules")).toBe(0)
  })

  it("is stricter for documents and requests, without blocking the calculation", () => {
    expect(send(40, "d", "POST", "/api/insurance-requests")).toBe(0)
    expect(send(1, "d", "POST", "/api/certificate")).toBeGreaterThan(0)
    expect(send(1, "d", "GET", "/api/insurance-requests")).toBe(0)
    expect(send(1, "d", "POST", "/api/tax/household")).toBe(0)
  })
})
