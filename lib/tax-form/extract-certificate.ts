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
  /** False when a scan or a photo leaves doubt about the amount */
  isSure: boolean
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

const PRINTED_CODE = /(?<![\d-])[12]\d{3}-\d{2}(?![\d-])/g
const textOf = (pages: PlacedText[][]) => pages.flat().map((item) => item.text).join(" ")

/** A tax return prints hundreds of codes, a certificate a few. A short version of the return names its tax year. */
export function isTaxReturn(pages: PlacedText[][]): boolean {
  const text = textOf(pages)
  const codes = new Set(text.match(PRINTED_CODE)).size
  if (codes > 60) return true
  const isOther = KIND.test(text) || /avertissement.extrait/i.test(text)
  return codes >= 3 && !isOther && /exercice\s+d.imposition\s+20\d\d/i.test(text)
}

function readRows(pages: PlacedText[][], amounts: RegExp, toAmount: (text: string) => number): Omit<CertificateRow, "isSure">[] {
  return pages.flatMap((items) => {
    const codes = find(items, CODE)
    return find(items, amounts).map((amount) => ({
      amount: toAmount(amount.text),
      left: toCode(before(amount, codes)),
      right: toCode(after(amount, codes)),
    }))
  })
}

const readKind = (text: string) => Number(text.match(KIND)?.[1]) || null
const readYear = (text: string) => Number(text.match(YEAR)?.[1]) || null

/** Null when these pages are not a tax certificate, or are a scan without text */
export function extractCertificate(source: PlacedText[][]): CertificateContent | null {
  const pages = cleanPages(source)
  const text = textOf(pages)
  const kind = readKind(text)
  if (!kind) return null
  return { kind, year: readYear(text), rows: readRows(pages, AMOUNT, parseBelgianAmount).map((row) => ({ ...row, isSure: true })) }
}

/** An amount whose points or comma were not recognised. It always has two decimals. */
const DAMAGED_AMOUNT = /(?<![\d.,/-])(?:\d{5,9}|\d[\d.,]*[.,][\d.,]*\d)(?![\d.,/-])/g
const parseDamagedAmount = (text: string) => Number(text.replace(/\D/g, "")) / 100

/**
 * A scan or a photo is read twice, in two sizes. Only an amount that is the same both times is sure.
 * The person fills in or confirms the others.
 */
export function extractScannedCertificate(first: PlacedText[][], second: PlacedText[][]): CertificateContent | null {
  const [a, b] = [first, second].map((source) => {
    const pages = cleanPages(source)
    const text = textOf(pages)
    const rows = readRows(pages, AMOUNT, parseBelgianAmount)
    return { kind: readKind(text), year: readYear(text), rows, damaged: readRows(pages, DAMAGED_AMOUNT, parseDamagedAmount) }
  })
  const agreed = <T,>(one: T | null, other: T | null) => (one !== null && other !== null && one !== other ? null : (one ?? other))
  const kind = agreed(a.kind, b.kind)
  if (!kind) return null

  const isIn = (rows: typeof a.rows, row: (typeof a.rows)[number]) =>
    rows.some(
      ({ amount, left, right }) =>
        amount === row.amount && ((left !== null && left === row.left) || (right !== null && right === row.right)),
    )
  return {
    kind,
    year: agreed(a.year, b.year),
    rows: [
      ...a.rows.map((row) => ({ ...row, isSure: isIn(b.rows, row) })),
      ...b.rows.map((row) => ({ ...row, isSure: isIn(a.rows, row) })),
      ...[...a.damaged, ...b.damaged].map((row) => ({ ...row, isSure: false })),
    ],
  }
}
