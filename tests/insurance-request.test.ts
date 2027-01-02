import { describe, expect, it } from "vitest"
import { buildChangeUrl, buildRequestUrl, findProblem, offersOnceThenMonth, parseRequest, readChange, type InsuranceRequest } from "@/lib/insurance-request"

const TODAY = new Date(2026, 11, 27)
const REQUEST: InsuranceRequest = {
  product: "pension",
  year: 2026,
  people: 2,
  amount: 1050,
  hasContract: false,
  rhythm: "month",
  wish: "safe",
  birthDate: "1990-05-12",
  name: "Test Inventé",
  contactBy: "phone",
  phone: "+32 470 00 00 00",
  email: "test@example.com",
  callTime: "evening",
}

describe("a request for an insurance offer", () => {
  it("by e-mail needs no phone number, and does not pass one on", () => {
    expect(parseRequest({ ...REQUEST, contactBy: "email", phone: "" }, TODAY)?.contactBy).toBe("email")
    expect(parseRequest({ ...REQUEST, contactBy: "email" }, TODAY)?.phone).toBe("")
    expect(parseRequest({ ...REQUEST, phone: "" }, TODAY)).toBeNull()
  })
  it("offers one payment this year and then monthly ones from October", () => {
    expect(offersOnceThenMonth(2027, new Date(2027, 8, 30))).toBe(false)
    expect(offersOnceThenMonth(2027, new Date(2027, 9, 1))).toBe(true)
    expect(offersOnceThenMonth(2028, new Date(2027, 11, 1))).toBe(false)
    expect(parseRequest({ ...REQUEST, rhythm: "once_then_month" }, TODAY)?.rhythm).toBe("once_then_month")
  })
  it("keeps a complete request as it is", () => expect(parseRequest(REQUEST, TODAY)).toEqual(REQUEST))
  it("drops everything the partner does not need", () =>
    expect(parseRequest({ ...REQUEST, income: 45000, status: "done" }, TODAY)).toEqual(REQUEST))
  it("may leave the amount open", () => expect(parseRequest({ ...REQUEST, amount: null }, TODAY)?.amount).toBeNull())

  it.each([
    { product: "car" },
    { product: "toString" },
    { year: 2020 },
    { people: 3 },
    { amount: -5 },
    { amount: "1050" },
    { hasContract: undefined },
    { rhythm: "week" },
    { wish: undefined },
    { birthDate: "2026-02-31" },
    { name: " " },
    { name: "a".repeat(121) },
    { phone: "call me" },
    { phone: "123" },
    { email: undefined },
    { email: "test@example" },
    { email: "deux mots@example.com" },
    { callTime: "night" },
  ])("refuses %o", (wrong) => expect(parseRequest({ ...REQUEST, ...wrong }, TODAY)).toBeNull())
  it.each([null, "text", []])("refuses %o as a whole", (body) => expect(parseRequest(body, TODAY)).toBeNull())
})

describe("the age for a new contract", () => {
  const stepOf = (change: Partial<InsuranceRequest>) => findProblem({ ...REQUEST, ...change }, TODAY)?.step
  it("is 18 to 64, to the day", () => {
    expect(stepOf({ birthDate: "2008-12-27" })).toBeUndefined()
    expect(stepOf({ birthDate: "2008-12-28" })).toBe("birth")
    expect(stepOf({ birthDate: "1961-12-28" })).toBeUndefined()
    expect(stepOf({ birthDate: "1961-12-27" })).toBe("birth")
  })
  it("does not stop someone who already has pension savings", () => {
    expect(stepOf({ birthDate: "1960-01-01", hasContract: true })).toBeUndefined()
    expect(stepOf({ birthDate: "1960-01-01", hasContract: true, product: "long_term" })).toBe("birth")
  })
})

it("only opens a real question to change it", () => {
  const read = (url: string) => readChange(new URL(url, "http://x").searchParams)
  expect(read(buildChangeUrl("contact"))).toBe("contact")
  expect(read("/x?modifier=check")).toBeNull()
  expect(read("/x?produit=pension")).toBeNull()
})

it("the address of the questions only holds the contract and the amount", () => {
  expect(buildRequestUrl("pension", 1050)).toBe("/dashboard/assurances/demande?produit=pension&montant=1050")
  expect(buildRequestUrl("long_term")).toBe("/dashboard/assurances/demande?produit=long_term")
})
