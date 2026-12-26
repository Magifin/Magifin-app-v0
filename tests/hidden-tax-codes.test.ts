import { readFileSync, readdirSync } from "node:fs"
import { expect, it } from "vitest"

/** Users must not be able to fill in their tax form for free by copying the codes from Magifin */
it("shows no code of the tax form", () => {
  const files = ["app", "components"]
    .flatMap((folder) =>
      readdirSync(folder, { recursive: true, encoding: "utf8" }).map((file) => `${folder}/${file}`),
    )
    .filter((file) => file.endsWith(".tsx"))
  files.push("lib/wizard/person-fields.ts", "lib/optimisations.ts", "lib/dashboard-items.ts", "lib/offers.ts")
  const withCode = files.filter((file) =>
    /\bcodes? \(?\d{3,4}\b|["'(][1-4]\d{3}(-\d\d)?["')]/i.test(readFileSync(file, "utf8")),
  )
  expect(withCode).toEqual([])
})
