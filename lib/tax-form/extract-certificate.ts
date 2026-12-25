import { AMOUNT, before, cleanPages, find, isOnLine, parseBelgianAmount, type PlacedText } from "./extract"

/*
 * Reads the amounts of a tax certificate ("fiche 281") in the browser. Each amount is printed next to
 * a three-digit code, on the left or on the right depending on who made the certificate. The browser
 * sends both neighbours: the server knows which codes exist.
 */

export interface CertificateRow {
  amount: number
  /** Closest number of three digits on the same line */
  left: number | null
  right: number | null
}

/** Everything that is sent to the server: no name, national number, employer or address */
export interface CertificateContent {
  /** 10 for a certificate 281.10 */
  kind: number
  /** Year of the income */
  year: number | null
  rows: CertificateRow[]
}

/** "250", or "1250-11" as on the tax return. Not a piece of a date, an amount or "281.10". */
const CODE = /(?<![\d.,/-])[12]?\d{3}(?:-\d{2})?(?![\d/-]|[.,]\d)/g
const KIND = /281\s?[.,]\s?(\d{2})(?!\d)/
const YEAR = /(?:ann[ée]e(?:\s+des\s+revenus)?|revenus(?:\s+de(?:\s+l.ann[ée]e)?)?)\s*:?\s*(20\d\d)(?!\d)/i

const toCode = (item: PlacedText | undefined) => (item ? Number(item.text.split("-")[0].slice(-3)) : null)

const after = (item: PlacedText, candidates: PlacedText[]) =>
  candidates.filter((candidate) => candidate.x > item.x && isOnLine(candidate, item)).sort((a, b) => a.x - b.x)[0]

/** Null when these pages are not a tax certificate, or are a scan without text */
export function extractCertificate(source: PlacedText[][]): CertificateContent | null {
  const pages = cleanPages(source)
  const text = pages.flat().map((item) => item.text).join(" ")
  const kind = text.match(KIND)
  if (!kind) return null
  const rows = pages.flatMap((items) => {
    const codes = find(items, CODE)
    return find(items, AMOUNT).map((amount) => ({
      amount: parseBelgianAmount(amount.text),
      left: toCode(before(amount, codes)),
      right: toCode(after(amount, codes)),
    }))
  })
  return { kind: Number(kind[1]), year: Number(text.match(YEAR)?.[1]) || null, rows }
}
