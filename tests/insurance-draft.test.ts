import { expect, it } from "vitest"
import { getDraftStep, parseDraft, type InsuranceDraft } from "@/lib/insurance-draft"

const today = new Date(2026, 11, 27)
const draft: InsuranceDraft = {
  ownerId: "a",
  product: "pension",
  year: 2026,
  step: "contact",
  answers: { amount: 600, rhythm: "month", wish: "safe", birthDate: "1988-04-03", name: "Test", contactBy: "phone", phone: "", email: "test@example.com", callTime: "noon" },
}
const stored = JSON.stringify(draft)

it("gives a started request back to the same account only", () => {
  expect(parseDraft(stored, "a", today)).toEqual(draft)
  expect(parseDraft(stored, "b", today)).toBeNull()
  expect(parseDraft(stored, undefined, today)).toBeNull()
})

it("forgets a started request when its year is over, or when it cannot be read", () => {
  expect(parseDraft(stored, "a", new Date(2027, 0, 2))).toBeNull()
  expect(parseDraft("{", "a", today)).toBeNull()
  expect(parseDraft("{}", "a", today)).toBeNull()
  expect(parseDraft(null, "a", today)).toBeNull()
})

it("continues where the person stopped, or at an earlier question without an answer", () => {
  expect(getDraftStep(draft, false)).toBe("contact")
  expect(getDraftStep({ ...draft, step: "check" }, false)).toBe("contact")
  expect(getDraftStep({ ...draft, step: "amount" }, false)).toBe("amount")
  expect(getDraftStep({ ...draft, answers: { ...draft.answers, wish: undefined } }, false)).toBe("wish")
})
