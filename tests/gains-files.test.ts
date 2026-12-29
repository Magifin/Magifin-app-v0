import { describe, expect, it } from "vitest"
import type { PlacedText } from "@/lib/tax-form/extract"
import { extractGains, extractScannedGains } from "@/lib/tax-form/extract-gains"

/** Invented statements: one array per line, with [text, x] or a text at the left */
type Cell = string | [string, number]
const page = (...lines: Cell[][]): PlacedText[][] => [
  lines.flatMap((cells, index) =>
    cells.map((cell) => {
      const [text, x] = typeof cell === "string" ? [cell, 40] : cell
      return { text, x, y: 800 - 16 * index, width: text.length * 5 }
    }),
  ),
]
const FOUND = { year: 2026, up: 14_000, down: 2_000, held: 1_400, isSure: true, hasOtherCurrency: false }

describe("reading the yearly statement of a bank", () => {
  it("finds the totals by their name, in French, Dutch and English", () => {
    expect(
      extractGains(
        page(
          ["Aperçu annuel 2026 de vos plus-values et moins-values réalisées"],
          ["Total des plus-values réalisées", ["14.000,00 EUR", 400]],
          ["Total des moins-values réalisées", ["-2.000,00 EUR", 400]],
          ["Plus-values latentes", ["9.999,00 EUR", 400]],
          ["Taxe retenue sur les plus-values", ["1.400,00 EUR", 400]],
          ["Précompte mobilier retenu sur dividendes", ["75,00 EUR", 400]],
        ),
      ),
    ).toEqual(FOUND)
    expect(
      extractGains(
        page(
          ["Jaaroverzicht 2026"],
          ["Gerealiseerde meerwaarden", ["14.000,00", 400]],
          ["Gerealiseerde minderwaarden", ["2.000,00", 400]],
          ["Ingehouden meerwaardebelasting", ["1.400,00", 400]],
        ),
      ),
    ).toEqual(FOUND)
    expect(
      extractGains(
        page(
          ["Realised gains, 01/01/2026 - 31/12/2026"],
          ["Total gains", ["14,000.00", 400]],
          ["Total losses", ["2,000.00", 400]],
          ["Tax withheld", ["1,400.00", 400]],
        ),
      ),
    ).toEqual(FOUND)
  })

  const HEADER: Cell[] = ["Titre", ["Quantité", 180], ["Plus-value", 260], ["Moins-value", 340], ["Taxe retenue", 430]]

  it("adds up the columns of a table, and compares them with its total", () => {
    const rows: Cell[][] = [
      ["Plus-values réalisées, année 2026"],
      HEADER,
      ["Fonds A", ["10,00", 180], ["9.000,00", 260], ["900,00", 435]],
      ["Action B", ["5,50", 180], ["2.000,00", 345]],
      ["ETF C", ["12,00", 180], ["5.000,00", 260], ["500,00", 435]],
    ]
    expect(extractGains(page(...rows))).toEqual(FOUND)
    const total: Cell[] = ["Total", ["14.000,00", 255], ["2.000,00", 345], ["1.400,00", 430]]
    expect(extractGains(page(...rows, total))).toEqual(FOUND)
    expect(extractGains(page(...rows, ["Total des plus-values", ...total.slice(1)]))).toEqual(FOUND)
    const wrong: Cell[] = ["Total", ["15.000,00", 255], ["2.000,00", 345], ["1.400,00", 430]]
    expect(extractGains(page(...rows, wrong))).toMatchObject({ up: null, down: 2_000, isSure: false })
  })

  it("splits one column with plus and minus", () => {
    const rows: Cell[][] = [
      ["Résultats réalisés du 01/01/2026 au 31/12/2026"],
      ["Date", ["Actif", 120], ["Prix", 220], ["Gain/perte", 320]],
      ["03/02/2026", ["BTC", 120], ["18.000,00", 220], ["11.500,00", 320]],
      ["04/05/2026", ["ETH", 120], ["2.000,00", 220], ["-1.200,00", 320]],
    ]
    const found = { year: 2026, up: 11_500, down: 1_200, held: null, isSure: true }
    expect(extractGains(page(...rows))).toMatchObject(found)
    expect(extractGains(page(...rows, ["Total", ["10.300,00", 320]]))).toMatchObject(found)
    expect(extractGains(page(["Gain net réalisé en 2026"], ["Gain net", ["10.300,00", 320]]))).toMatchObject({ up: 10_300, down: 0 })
  })

  it("leaves out what does not add up", () => {
    const lines = (net: string): Cell[][] => [
      ["Total des plus-values", ["14.000,00", 400]],
      ["Total des moins-values", ["2.000,00", 400]],
      ["Résultat net", [net, 400]],
    ]
    expect(extractGains(page(...lines("12.000,00")))).toMatchObject({ up: 14_000, down: 2_000, isSure: true })
    expect(extractGains(page(...lines("11.000,00")))).toMatchObject({ up: null, down: null, isSure: false })
    expect(extractGains(page(["Total des plus-values", ["14.000,00", 400]], ["Résultat net", ["12.000,00", 400]]))).toMatchObject({
      up: 14_000,
      down: 2_000,
    })
    // A tax that was perhaps never withheld
    expect(
      extractGains(page(["Total des plus-values", ["14.000,00", 400]], ["Taxe sur les plus-values", ["1.400,00", 400]])),
    ).toMatchObject({ up: 14_000, held: null, isSure: false })
  })

  it("says when amounts are in another currency, and refuses another document", () => {
    expect(extractGains(page(["Realised gains 2026"], ["Total gains", ["$ 14,000.00", 400]]))?.hasOtherCurrency).toBe(true)
    expect(extractGains(page(["Relevé de compte"], ["Solde", ["14.000,00", 400]]))).toBeNull()
  })

  it("reads a photo twice, and only keeps what is the same", () => {
    const read = (up: string) => page(["Plus-values, année 2026"], ["Total des plus-values", [up, 400]], ["Taxe retenue", ["1.400,00", 400]])
    expect(extractScannedGains(read("14.000,00"), read("14.000,00"))).toMatchObject({ up: 14_000, held: 1_400, isSure: true })
    expect(extractScannedGains(read("14.000,00"), read("74.000,00"))).toMatchObject({ up: null, held: 1_400, isSure: false })
  })
})
