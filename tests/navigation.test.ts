import { describe, expect, it } from "vitest"
import { PAGE_SIZE, readPage } from "@/lib/read-page"
import { getSafeRedirect, withRedirect } from "@/lib/safe-redirect"

describe("way back after login or a new account", () => {
  it("survives going from login to sign-up", () => {
    const link = withRedirect("/auth/sign-up", "/dashboard/simulations/1?x=a&y=b")
    const redirect = new URL(link, "http://x").searchParams.get("redirect")
    expect(getSafeRedirect(redirect)).toBe("/dashboard/simulations/1?x=a&y=b")
  })
  it("leaves the usual address short", () => {
    expect(withRedirect("/auth/login", "/dashboard")).toBe("/auth/login")
  })
  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "/auth/login"])("refuses %s", (value) =>
    expect(getSafeRedirect(value)).toBe("/dashboard"),
  )
})

describe("pages of a long list", () => {
  const page = (query: string) => readPage(new URLSearchParams(query))
  it("follow each other without a gap", () => {
    expect(page("")).toEqual({ from: 0, to: PAGE_SIZE - 1 })
    expect(page(`offset=${PAGE_SIZE}`)).toEqual({ from: PAGE_SIZE, to: 2 * PAGE_SIZE - 1 })
    expect(page("limit=1")).toEqual({ from: 0, to: 0 })
  })
  it.each(["offset=-1", "offset=abc", "limit=0&offset=x", "limit=99999999999"])("ignore a wrong %s", (query) => {
    const { from, to } = page(query)
    expect(from).toBe(0)
    expect(to).toBeLessThan(100)
  })
  it("have a maximum size", () => expect(page("limit=5000")).toEqual({ from: 0, to: 99 }))
})
