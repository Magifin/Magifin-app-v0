import { describe, expect, it } from "vitest"
import { getNeededDocuments, getProofs } from "@/lib/dashboard-items"
import { toCertificate } from "@/lib/fiscal/belgium/tax-form/certificates"
import type { PlacedText } from "@/lib/tax-form/extract"
import { extractCertificate } from "@/lib/tax-form/extract-certificate"
import { withDefaultAnswers } from "@/lib/wizard/answers"
import { addCertificate, defaultMode, isAlreadyCounted, type Certificate } from "@/lib/wizard/certificate"
import { readAnswers } from "@/lib/wizard/read-answers"

/** Invented certificates. Each line is [text, x][]. */
const page = (...lines: [string, number][][]): PlacedText[] =>
  lines.flatMap((line, index) => line.map(([text, x]) => ({ text, x, y: 700 - index * 14, width: text.length * 5 })))
const heading = (kind: string): [string, number][] => [[`FICHE N° 281.${kind} - ANNÉE 2025`, 200]]
const read = (...pages: PlacedText[][]) => {
  const content = extractCertificate(pages)
  if (!content) throw new Error("not a certificate")
  const reading = toCertificate(content)
  if ("error" in reading) throw new Error(reading.error)
  return reading.certificate
}
const values = ({ amounts }: Certificate) => Object.fromEntries(amounts.map(({ id, value }) => [id, value]))

const salary = page(
  heading("10"),
  [["Rémunérations", 40], ["45.000,00", 400], ["250", 500]],
  [["Précompte professionnel", 40], ["12 000,50", 400], ["286", 500]],
  [["Cotisation spéciale pour la sécurité sociale", 40], ["0,00", 400], ["287", 500]],
  [["Pécule de vacances anticipé", 40], ["0,00", 400], ["251", 500]],
)

describe("reading a tax certificate", () => {
  it("reads the amounts with the code on the right", () => {
    const certificate = read(salary)
    expect(certificate).toMatchObject({ name: "Fiche de salaire 281.10", year: 2025, unsure: 0, notRead: [] })
    expect(values(certificate)).toEqual({ salary: 45_000, taxWithheld: 12_000.5, socialContributionWithheld: 0 })
  })

  it("reads the amounts with the code on the left, also with two on one line", () => {
    const certificate = read(
      page(heading("13"), [["Allocations 260", 40], ["9.000,00", 200], ["286", 300], ["900,00", 400]]),
    )
    expect(values(certificate)).toEqual({ unemployment: 9_000, taxWithheld: 900 })
  })

  it("reads codes written as on the tax return", () => {
    expect(values(read(page(heading("60"), [["Montant à indiquer : 1361-94", 40], ["1.020,00", 400]])))).toEqual({
      pensionSavings: 1_020,
    })
  })

  it("counts a certificate that is printed twice only once", () => {
    expect(values(read(salary, salary))).toEqual(values(read(salary)))
  })

  it("leaves out a code with two different amounts", () => {
    const other = page([["Rémunérations", 40], ["30.000,00", 400], ["250", 500]])
    expect(read(salary, other)).toMatchObject({ unsure: 1 })
    expect(values(read(salary, other))).not.toHaveProperty("salary")
  })

  it("reports amounts without a question", () => {
    const certificate = read(
      page(heading("20"), [["400", 40], ["60.000,00", 200]], [["407", 40], ["10.000,00", 200]], [["402", 40], ["500,00", 200]]),
    )
    expect(values(certificate)).toEqual({ directorPay: 60_000, directorTaxWithheld: 10_000 })
    expect(certificate.notRead).toEqual([500])
  })

  it("never guesses which side the code is on", () => {
    const line = page(heading("10"), [["250", 40], ["45.000,00", 200], ["286", 300]])
    expect(() => read(line)).toThrow("pas ses montants")
  })

  it("refuses other documents", () => {
    expect(extractCertificate([page([["Fiche de paie de mars 2025", 40]], [["Net à payer", 40], ["2.100,00", 400]])])).toBeNull()
    expect(() => read(page(heading("99")))).toThrow("281.99")
  })
})

describe("adding a certificate to the answers", () => {
  const answers = withDefaultAnswers({ taxYear: 2026, status: "Salarie", householdSituation: "Isole" })
  const certificate = read(salary)

  it("fills in an empty simulation", () => {
    expect(defaultMode(answers, "you", certificate)).toBe("add")
    const next = addCertificate(answers, certificate.amounts, "you", "add")
    expect(next).toMatchObject({ annualGrossIncome: 45_000, taxesAlreadyPaid: 12_000.5, you: { socialContributionWithheld: 0 } })
    expect(answers.annualGrossIncome).toBe(0)
    expect(readAnswers(next)).toEqual(next)
  })

  it("asks what to do when there is already a salary", () => {
    const once = addCertificate(answers, certificate.amounts, "you", "add")
    expect(defaultMode(once, "you", certificate)).toBeNull()
    expect(isAlreadyCounted(once, "you", certificate)).toBe(true)
    expect(addCertificate(once, certificate.amounts, "you", "replace").annualGrossIncome).toBe(45_000)
    expect(addCertificate(once, certificate.amounts, "you", "add")).toMatchObject({
      annualGrossIncome: 90_000,
      taxesAlreadyPaid: 24_001,
    })
  })

  it("adds the tax withheld on a pension to that of the salary", () => {
    const once = addCertificate(answers, certificate.amounts, "you", "add")
    const pension = read(page(heading("11"), [["228", 40], ["5.000,00", 200]], [["225", 40], ["500,00", 200]]))
    expect(defaultMode(once, "you", pension)).toBe("add")
    expect(addCertificate(once, pension.amounts, "you", "add")).toMatchObject({ taxesAlreadyPaid: 12_500.5, you: { pension: 5_000 } })
  })

  it("keeps the amounts of a partner counted", () => {
    const couple = { ...answers, householdSituation: "Couple" as const }
    const next = addCertificate(couple, certificate.amounts, "partner", "add")
    expect(next).toMatchObject({ householdSituation: "CoupleDeuxRevenus", partner: { salary: 45_000 }, annualGrossIncome: 0 })
  })

  it("opens the questions of the income it adds", () => {
    const selfEmployed = { ...answers, status: "Independant" as const, alsoSalary: "Non" as const }
    expect(addCertificate(selfEmployed, certificate.amounts, "you", "add").alsoSalary).toBe("Oui")
    const director = read(page(heading("20"), [["400", 40], ["60.000,00", 200]], [["409", 40], ["300,00", 200]]))
    const next = addCertificate(answers, director.amounts, "you", "add")
    expect(next).toMatchObject({ alsoSelfEmployed: true, you: { directorPay: 60_000, directorEmployee: 1 } })
  })
})

describe("documents page", () => {
  it("lists what a self-employed person needs", () => {
    const answers = withDefaultAnswers({
      status: "Independant",
      householdSituation: "Isole",
      you: { professionIncome: 40_000, professionExpenses: 9_000 },
    })
    expect(getNeededDocuments(answers).map((d) => [d.id, d.group, d.filledIn])).toEqual([
      ["accounts", "income", true],
      ["contributions", "advantage", false],
    ])
    expect(getProofs(answers).map((proof) => proof.id)).toEqual(["expenses"])
  })

  it("asks the certificate of the company, not accounts, from someone who runs their own company", () => {
    const answers = withDefaultAnswers({ status: "Independant", householdSituation: "Isole", you: { directorPay: 60_000 } })
    expect(getNeededDocuments(answers).map((d) => d.id)).toEqual(["director"])
  })
})
