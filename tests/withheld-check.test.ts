import { expect, it } from "vitest"
import { isWithheldAboveSalary } from "@/lib/wizard/people"

it.each([
  ["a missing zero in the salary", { salary: 3000, taxWithheld: 5000 }, true],
  ["usual amounts", { salary: 30000, taxWithheld: 5000 }, false],
  ["tax withheld on a pension only", { taxWithheld: 5000 }, false],
  ["nothing filled in", {}, false],
])("asks to check the amounts: %s", (_, details, expected) => {
  expect(isWithheldAboveSalary(details)).toBe(expected)
})
