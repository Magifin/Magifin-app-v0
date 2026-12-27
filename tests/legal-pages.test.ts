import { existsSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { COMPANY, isComplete, LEGAL_LINKS } from "@/lib/company"
import { FAQ, MAIN_QUESTIONS } from "@/lib/faq"

describe("legal pages", () => {
  it.each([...LEGAL_LINKS.map(({ href }) => href), "/securite", "/faq"])("%s exists", (href) =>
    expect(existsSync(`app${href}/page.tsx`)).toBe(true),
  )
  it("stay provisional until every detail of the company is known", () => {
    const company = { name: "Exemple SRL", address: "Rue 1", number: "0000.000.000", email: "a@example.com", phone: "1" }
    expect(isComplete(company)).toBe(true)
    for (const key of Object.keys(COMPANY)) expect(isComplete({ ...company, [key]: null })).toBe(false)
  })
})

describe("questions", () => {
  const all = FAQ.flatMap(({ items }) => items)
  it("of the home page are all on the FAQ page", () =>
    expect(all).toEqual(expect.arrayContaining(MAIN_QUESTIONS)))
  it("are asked once", () => expect(new Set(all.map(({ question }) => question)).size).toBe(all.length))
})
