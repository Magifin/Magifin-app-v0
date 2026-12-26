/*
 * Finds what someone filled in on a tax return, from the position of the text on the page. Runs in
 * the browser, so that the document itself never leaves the computer. It does not know what a code
 * means: the server does.
 */

/** A piece of text, in points from the bottom left of the page */
export interface PlacedText {
  text: string
  x: number
  y: number
  width: number
}

export interface ForeignRow {
  country: string
  code: number
  amount: number
  /** Taxed abroad and exempt in Belgium, except for the rate on other income */
  isExempt: boolean
}

/** Everything that is sent to the server: no name, national number or address */
export interface TaxFormContent {
  /** One code with its value on each line, for example "1250-11 45.000,00" */
  text: string
  foreign: ForeignRow[]
}

const PRINTED_CODE = /(?<![\d-])[1-4]\d{3}-\d{2}(?![\d-])/g
export const AMOUNT = /(?<![\d.,])(?:\d{1,3}(?:[. ]\d{3})+|\d+),\d{2}(?![\d,]|\s*%)/g
const DOTS = /^[.…\s]+$/
/** Filled in values sit slightly above the dotted line of their code. Lines are 8 points or more apart. */
const SAME_LINE = 5

export const isOnLine = (a: PlacedText, b: PlacedText) => Math.abs(a.y - b.y) <= SAME_LINE

/** Every match in the text, with its own place on the page */
export const find = (items: PlacedText[], pattern: RegExp): PlacedText[] =>
  items.flatMap((item) =>
    [...item.text.matchAll(pattern)].map((match) => ({
      ...item,
      text: match[0],
      x: item.x + (item.width * match.index) / item.text.length,
    })),
  )

/** The closest one to the left, on the same line */
export const before = (item: PlacedText, candidates: PlacedText[]) =>
  candidates
    .filter((candidate) => candidate.x < item.x && isOnLine(candidate, item))
    .sort((a, b) => b.x - a.x || Math.abs(a.y - item.y) - Math.abs(b.y - item.y))[0]

export const parseBelgianAmount = (text: string) => Number(text.replace(/[. ]/g, "").replace(",", "."))

function readForeignRows(items: PlacedText[]): ForeignRow[] {
  const headings = items.flatMap((item) => {
    if (/réserve de progressivité|réduction d.impôt pour revenus d.origine étrangère/i.test(item.text)) {
      return [{ y: item.y, isExempt: true }]
    }
    return /réduction de moitié de l|en France ou aux Pays-Bas/i.test(item.text) ? [{ y: item.y, isExempt: false }] : []
  })
  const countries = items.filter((item) => /^[\p{L}' -]{3,}$/u.test(item.text) && item.text === item.text.toUpperCase())
  const codes = items.filter((item) => /^[1-4]\d{3}$/.test(item.text))
  return find(items, AMOUNT).flatMap((amount) => {
    const code = before(amount, codes)
    const country = code && before(code, countries)
    if (!country) return []
    const heading = headings.filter(({ y }) => y > code.y + SAME_LINE).sort((a, b) => a.y - b.y)[0]
    return [
      {
        country: country.text,
        code: Number(code.text),
        amount: parseBelgianAmount(amount.text),
        isExempt: heading?.isExempt ?? false,
      },
    ]
  })
}

/** Without empty pieces of text and without special spaces */
export const cleanPages = (pages: PlacedText[][]) =>
  pages.map((items) =>
    items
      .map((item) => ({ ...item, text: item.text.replace(/[\u00a0\u202f]/g, " ").trim() }))
      .filter((item) => item.text),
  )

/** Null when these pages are not a tax return, or are a scan without text */
export function extractTaxForm(pages: PlacedText[][]): TaxFormContent | null {
  const clean = cleanPages(pages)
  const start = clean.flat().map((item) => item.text).join(" ")
  const year = start.match(/exercice\s+d.imposition\s+20\d\d/i)?.[0]
  const region = start.match(/région\s+(?:wallonne|flamande|de\s+bruxelles)/i)?.[0]
  const isPrinted = clean.some((items) => find(items, PRINTED_CODE).length > 0)

  const lines: string[] = []
  for (const items of clean) {
    const codes = isPrinted ? find(items, PRINTED_CODE) : items.filter((item) => /^[1-4]\d{3}$/.test(item.text))
    const add = (value: PlacedText, text = value.text) => {
      const code = before(value, codes)
      if (code) lines.push(`${code.text} ${text}`)
    }
    find(items, AMOUNT).forEach((amount) => add(amount))

    // A number of children is written on dots. Any other number belongs to the printed text.
    const dots = items.filter((item) => DOTS.test(item.text))
    items
      .filter((item) => /^\d{1,3}$/.test(item.text))
      .filter((item) => dots.some((dot) => isOnLine(item, dot) && item.x >= dot.x - 3 && item.x <= dot.x + dot.width))
      .forEach((count) => add(count))

    const boxes = items.filter((item) => item.text.startsWith("□"))
    boxes
      .filter((box) =>
        items.some(
          (item) =>
            item !== box && [...item.text].length === 1 && isOnLine(item, box) && Math.abs(item.x - box.x) <= 6,
        ),
      )
      .forEach((box) => add(box, "X"))
  }
  if (!lines.length) return null
  return {
    text: [year, region, ...lines].filter(Boolean).join("\n"),
    foreign: isPrinted ? clean.flatMap(readForeignRows) : [],
  }
}
