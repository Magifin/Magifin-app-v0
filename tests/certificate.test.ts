import { describe, expect, it } from "vitest"
import { getNeededDocuments, getProofs } from "@/lib/dashboard-items"
import { toCertificate } from "@/lib/fiscal/belgium/tax-form/certificates"
import type { PlacedText } from "@/lib/tax-form/extract"
import { extractCertificate, extractScannedCertificate, isTaxReturn } from "@/lib/tax-form/extract-certificate"
import { cleanScan } from "@/lib/tax-form/clean-scan"
import { placeLines } from "@/lib/tax-form/recognise-text"
import { withDefaultAnswers } from "@/lib/wizard/answers"
import { addCertificate, defaultMode, isAlreadyCounted, linkCopy, type Certificate } from "@/lib/wizard/certificate"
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
    expect(certificate).toMatchObject({ name: "Fiche de salaire 281.10", year: 2025, notRead: [] })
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

  it("lets the person choose when a code has two different amounts", () => {
    const other = page([["Rémunérations", 40], ["30.000,00", 400], ["250", 500]])
    expect(read(salary, other).amounts[0]).toEqual({
      id: "salary",
      label: expect.any(String),
      value: null,
      candidates: [45_000, 30_000],
    })
    expect(read(salary, other).amounts[1].value).toBe(12_000.5)
  })

  it("asks for the usual amounts that are not found", () => {
    expect(values(read(page(heading("10"))))).toEqual({ salary: null, taxWithheld: null, socialContributionWithheld: null })
  })

  it("recognises a tax return by its many codes", () => {
    const codes = Array.from({ length: 80 }, (_, i): [string, number][] => [[`${1_100 + i}-50`, 40]])
    expect(isTaxReturn([page(...codes)])).toBe(true)
    expect(isTaxReturn([salary])).toBe(false)
  })

  it("recognises a short tax return by its tax year", () => {
    const title: [string, number][] = [["Exercice d'imposition 2026 - Revenus de l'année 2025", 100]]
    const codes = ["1030-37", "1250-11", "1286-72"].map((code): [string, number][] => [[code, 40]])
    expect(isTaxReturn([page(title, ...codes)])).toBe(true)
    expect(isTaxReturn([page(title)])).toBe(false)
    expect(isTaxReturn([page(heading("10"), title, ...codes)])).toBe(false)
    expect(isTaxReturn([page([["Avertissement-extrait de rôle", 100]], title, ...codes)])).toBe(false)
  })

  it("reports amounts without a question", () => {
    const certificate = read(
      page(heading("20"), [["400", 40], ["60.000,00", 200]], [["407", 40], ["10.000,00", 200]], [["402", 40], ["500,00", 200]]),
    )
    expect(values(certificate)).toEqual({ directorPay: 60_000, directorTaxWithheld: 10_000, directorContributions: null })
    expect(certificate.notRead).toEqual([500])
  })

  it("never guesses which side the code is on", () => {
    const line = page(heading("10"), [["250", 40], ["45.000,00", 200], ["286", 300]])
    expect(values(read(line))).toMatchObject({ salary: null, taxWithheld: null })
  })

  it("refuses other documents", () => {
    expect(extractCertificate([page([["Fiche de paie de mars 2025", 40]], [["Net à payer", 40], ["2.100,00", 400]])])).toBeNull()
    expect(() => read(page(heading("99")))).toThrow("281.99")
  })
})

describe("reading a scan or a photo", () => {
  const scan = (salaryText: string, withheldText = "12.000,50", year = "2025") => [
    page(
      [[`FICHE N° 281.10 - ANNÉE ${year}`, 200]],
      [["Rémunérations", 40], [salaryText, 400], ["250", 500]],
      [["Précompte professionnel", 40], [withheldText, 400], ["286", 500]],
    ),
  ]
  const readScan = (...readings: [PlacedText[][], PlacedText[][]]) => {
    const reading = toCertificate(extractScannedCertificate(...readings)!)
    if ("error" in reading) throw new Error(reading.error)
    return reading.certificate
  }

  it("fills in an amount that is the same in both readings", () => {
    expect(values(readScan(scan("45.000,00"), scan("45.000,00")))).toMatchObject({ salary: 45_000, taxWithheld: 12_000.5 })
  })

  it("only proposes an amount that differs, or that lost its comma", () => {
    const { amounts } = readScan(scan("45.000,00", "1200050"), scan("46.000,00", "1200050"))
    expect(amounts[0]).toMatchObject({ value: null, candidates: [45_000, 46_000] })
    expect(amounts[1]).toMatchObject({ value: null, candidates: [12_000.5] })
  })

  it("does not choose between two years", () => {
    expect(readScan(scan("45.000,00"), scan("45.000,00", "12.000,50", "2023")).year).toBeNull()
  })

  it("keeps an amount with a space together, but not a code next to an amount", () => {
    const word = (text: string, x0: number, x1: number) => ({ text, bbox: { x0, x1, y0: 0, y1: 20 } })
    const texts = (...words: ReturnType<typeof word>[]) => placeLines([{ words }]).map((item) => item.text)
    expect(texts(word("45", 0, 20), word("000,00", 45, 100))).toEqual(["45 000,00"])
    expect(texts(word("250", 0, 30), word("120,00", 80, 130))).toEqual(["250", "120,00"])
  })

  it("straightens a page and removes the borders of a table", () => {
    const width = 1_000
    const height = 1_000
    const data = new Uint8Array(width * height).fill(120) // A page in the shadow
    const draw = (x0: number, y0: number, w: number, h: number) => {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) data[(y + Math.round(x * 0.035)) * width + x] = 20
    }
    for (let line = 0; line < 8; line++) for (let i = 0; i < 40; i++) draw(150 + i * 15, 200 + line * 60, 8, 12)
    draw(120, 185, 700, 2)
    const clean = cleanScan({ data, width, height })
    const ink = (y: number) => clean.data.subarray(y * width, (y + 1) * width).filter((value) => value < 128).length
    const rows = Array.from({ length: height }, (_, y) => ink(y))
    // Eight sharp lines of letters, and nothing left of the border
    expect(rows.filter((count) => count > 250).length).toBeGreaterThanOrEqual(8 * 9)
    expect(rows.filter((count) => count > 0).length).toBeLessThan(8 * 18)
    expect(clean.data[50 * width + 500]).toBeGreaterThan(240)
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

  it("leaves an empty amount as it is", () => {
    const once = addCertificate(answers, certificate.amounts, "you", "add")
    const empty = certificate.amounts.map((amount) => ({ ...amount, value: amount.id === "salary" ? 50_000 : null }))
    expect(addCertificate(once, empty, "you", "replace")).toMatchObject({ annualGrossIncome: 50_000, taxesAlreadyPaid: 12_000.5 })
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

  it("replaces what was left of the same certificate instead of adding it twice", () => {
    const once = addCertificate(answers, certificate.amounts, "you", "add")
    const emptied = { ...once, annualGrossIncome: 0 }
    expect(defaultMode(emptied, "you", certificate)).toBe("replace")
    expect(addCertificate(emptied, certificate.amounts, "you", "replace")).toMatchObject({
      annualGrossIncome: 45_000,
      taxesAlreadyPaid: 12_000.5,
    })
    // The tax withheld can also hold the part of a pension, so the person decides
    expect(defaultMode({ ...emptied, you: { ...emptied.you, pension: 5_000 } }, "you", certificate)).toBeNull()
  })

  it("links the kept copy, and only accepts ids of files", () => {
    const [first, second] = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"]
    const linked = linkCopy(answers, certificate, [first], "add")
    expect(linked.keptDocuments).toEqual({ salary: [first] })
    expect(linkCopy(linked, certificate, [second], "add").keptDocuments).toEqual({ salary: [first, second] })
    expect(linkCopy(linked, certificate, [second], "replace").keptDocuments).toEqual({ salary: [second] })
    const couple = { ...linked, householdSituation: "Couple" as const }
    expect(linkCopy(couple, certificate, [second], "replace").keptDocuments).toEqual({ salary: [first, second] })
    expect(readAnswers(linked)?.keptDocuments).toEqual({ salary: [first] })
    expect(readAnswers({ ...linked, keptDocuments: { salary: ["../x", first], evil: [first] } })?.keptDocuments).toEqual({
      salary: [first],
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

  it("says where the amount of each paper comes from", () => {
    const stateOf = (saved: Parameters<typeof withDefaultAnswers>[0]) =>
      getNeededDocuments(withDefaultAnswers({ status: "Salarie", householdSituation: "Isole", ...saved })).map((d) => d.state)
    const typed = { annualGrossIncome: 45_000, taxesAlreadyPaid: 12_000 }
    expect(stateOf({})).toEqual(["missing"])
    expect(stateOf(typed)).toEqual(["typed"])
    expect(stateOf({ ...typed, documentSteps: ["revenu"] })).toEqual(["return"])
    expect(stateOf({ ...typed, documentSteps: ["revenu"], readCertificates: ["salary"] })).toEqual(["certificate"])
    // Two papers of one question: only one of them has to be in the tax return
    const two = { ...typed, you: { pension: 9_000, dividendTaxWithheld: 120 }, documentSteps: ["otherIncome"] }
    expect(stateOf(two)).toEqual(["typed", "filled", "filled"])
  })

  it("remembers which certificates were read", () => {
    const amounts = [{ id: "salary" as const, label: "", value: 30_000, candidates: [] }]
    const read = addCertificate(withDefaultAnswers({ status: "Salarie", householdSituation: "Isole" }), amounts, "you", "add")
    expect(read.readCertificates).toEqual(["salary"])
    expect(readAnswers(read)?.readCertificates).toEqual(["salary"])
    expect(readAnswers({ ...read, readCertificates: ["salary", "evil"] })?.readCertificates).toEqual(["salary"])
  })
})
