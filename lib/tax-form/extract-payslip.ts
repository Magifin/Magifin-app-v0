import { AMOUNT, cleanPages, parseBelgianAmount, type PlacedText } from "./extract"

/*
 * Reads the amounts of a monthly payslip ("fiche de paie") in the browser. Unlike a tax certificate it
 * has no codes, and every payroll office has its own layout: the amounts are found by their name, on the
 * same line or just below it. Nothing of a payslip is sent to the server before the person has checked it.
 */

export type PayslipAmountId = "gross" | "taxable" | "withheld" | "contribution"

export interface PayslipAmount {
  /** Null when it was not found, or not read with certainty */
  value: number | null
  /** What it probably is, for the person to choose from */
  candidates: number[]
}

export type WorkerKind = "employee" | "worker" | "official"

export interface Payslip {
  /** 1 to 12. Null when the payslip does not say. */
  month: number | null
  year: number | null
  worker: WorkerKind | null
  amounts: Record<PayslipAmountId, PayslipAmount>
}

/** Names of the amounts, in French and in Dutch. A payslip follows the language of the employer. */
const NAMES: Record<PayslipAmountId, RegExp> = {
  gross: /\b(?:brut(?!e? imposable)e?|bruto(?! ?belast)(?:loon|wedde|bezoldiging)?)(?![\p{L}])/iu,
  taxable: /(?:imposable|belastbaar|belastbare)(?!\p{L})/iu,
  withheld: /pr[ée]compte(?:\s+prof\p{L}*\.?)?|bedrijfsvoorheffing/iu,
  contribution: /cotis\p{L}*\.?\s+sp[ée]c\p{L}*\.?|bijzondere\s+(?:sociale\s+)?bijdrage|bijz\.\s*bijdr\p{L}*\.?/iu,
}
const IDS = Object.keys(NAMES) as PayslipAmountId[]

/** Amounts with nearly the same name, of a whole year, or that are only a part of it */
const OTHER_LINE =
  /cumul|gecumul|depuis le|annuel|jaar(?:lijks|totaal)|non[\s-]*imposable|niet[\s-]*belastbaar|exon[ée]r|vrijgesteld|r[ée]duction|vermindering|bonus|werkbonus|patronal|werkgever|108\s*%/i

const TITLE =
  /fiche\s+de\s+(?:paie|paye|salaire)|bulletin\s+de\s+paie|d[ée]compte\s+(?:de\s+)?(?:paie|salaire|r[ée]mun)|net\s+(?:à|a)\s+payer|net\s+pay[ée]|loonbrief|loonafrekening|loonfiche|netto/i
const YEARLY = /compte\s+individuel|individuele\s+rekening/i

interface Line {
  text: string
  /** Position of the text at this character */
  xAt: (index: number) => number
}

const SAME_LINE = 3

/** Pieces of text next to each other become one line, because some payslips place every word apart */
function toLines(items: PlacedText[]): Line[] {
  const rows: PlacedText[][] = []
  for (const item of [...items].sort((a, b) => b.y - a.y)) {
    const row = rows.at(-1)
    if (row && row[0].y - item.y <= SAME_LINE) row.push(item)
    else rows.push([item])
  }
  return rows.map((row) => {
    const pieces: { start: number; item: PlacedText }[] = []
    let text = ""
    for (const item of row.sort((a, b) => a.x - b.x)) {
      // Two spaces, so that amounts next to each other stay apart
      if (text) text += "  "
      pieces.push({ start: text.length, item })
      text += item.text
    }
    return {
      text,
      xAt: (index) => {
        const { start, item } = pieces.findLast((piece) => piece.start <= index)!
        return item.x + (item.width * Math.min(index - start, item.text.length)) / item.text.length
      },
    }
  })
}

interface Placed {
  value: number
  start: number
  left: number
  right: number
}

const amountsOf = (line: Line): Placed[] =>
  [...line.text.matchAll(AMOUNT)].map((match) => ({
    value: parseBelgianAmount(match[0]),
    start: match.index,
    left: line.xAt(match.index),
    right: line.xAt(match.index + match[0].length - 1),
  }))

/** Every name on this line, with the place where the next one starts */
function namesOf(line: Line) {
  const names = IDS.flatMap((id) =>
    [...line.text.matchAll(new RegExp(NAMES[id], "giu"))].map((match) => ({ id, start: match.index, end: match.index + match[0].length })),
  ).sort((a, b) => a.start - b.start)
  return names.map((name, index) => ({ ...name, next: names[index + 1]?.start ?? line.text.length }))
}

function readAmounts(pages: PlacedText[][]): Record<PayslipAmountId, number[]> {
  const found: Record<PayslipAmountId, Set<number>> = {
    gross: new Set(),
    taxable: new Set(),
    withheld: new Set(),
    contribution: new Set(),
  }
  for (const items of pages) {
    const lines = toLines(items)
    lines.forEach((line, index) => {
      if (OTHER_LINE.test(line.text)) return
      const amounts = amountsOf(line)
      const names = namesOf(line)
      const below = lines[index + 1]
      for (const { id, start, end, next } of names) {
        const beside = amounts.filter((amount) => amount.start >= end && amount.start < next)
        if (beside.length > 0) {
          beside.forEach(({ value }) => found[id].add(value))
          continue
        }
        // A row of titles, with the amounts on the row below
        if (amounts.length > 0 || !below || namesOf(below).length > 0) continue
        const [left, right] = [line.xAt(start), line.xAt(end - 1)]
        const limit = next < line.text.length ? line.xAt(next) : Infinity
        amountsOf(below)
          .filter((amount) => amount.right >= left && amount.left <= Math.max(right, left + 40) && amount.left < limit)
          .forEach(({ value }) => found[id].add(value))
      }
    })
  }
  // The amount a percentage was taken of is often printed on the same line
  const without = (values: Set<number>, ...bases: Set<number>[]) => {
    const own = [...values].filter((value) => !bases.some((base) => base.has(value)))
    return own.length ? own : [...values]
  }
  return {
    gross: [...found.gross],
    taxable: without(found.taxable, found.gross),
    withheld: without(found.withheld, found.taxable, found.gross),
    contribution: without(found.contribution, found.taxable, found.gross),
  }
}

const MONTHS = [
  /janvier|januari/i,
  /f[ée]vrier|februari/i,
  /mars|maart/i,
  /avril|april/i,
  /mai|mei/i,
  /juin|juni/i,
  /juillet|juli/i,
  /ao[ûu]t|augustus/i,
  /septembre|september/i,
  /octobre|oktober/i,
  /novembre|november/i,
  /d[ée]cembre|december/i,
]
const NAMED_MONTH = new RegExp(`(?<!\\p{L})(${MONTHS.map((month) => month.source).join("|")})\\s+(20\\d\\d)(?!\\d)`, "giu")
const PERIOD = /(\d{2})[/.-](\d{2})[/.-](20\d\d)\s*(?:au|à|-|–|tot|t\/m)\s*\d{2}[/.-](\d{2})[/.-](20\d\d)/gi
const SHORT_PERIOD = /(?:p[ée]riode|mois|maand)\s*:?\s*(\d{2})\s*[/.-]\s*(20\d\d)(?!\d)/gi

/** A payslip also prints other dates, such as the first day at work: two different months give no answer */
function readPeriod(text: string): { month: number; year: number } | null {
  const periods = [
    [...text.matchAll(PERIOD)]
      .filter(([, , month, year, lastMonth, lastYear]) => month === lastMonth && year === lastYear)
      .map(([, , month, year]) => `${year}-${Number(month)}`),
    [...text.matchAll(SHORT_PERIOD)].map(([, month, year]) => `${year}-${Number(month)}`),
    [...text.matchAll(NAMED_MONTH)].map(([, name, year]) => `${year}-${MONTHS.findIndex((month) => month.test(name)) + 1}`),
  ]
  const unique = periods.map((kind) => [...new Set(kind)]).find((kind) => kind.length > 0)
  if (unique?.length !== 1) return null
  const [year, month] = unique[0].split("-").map(Number)
  return month >= 1 && month <= 12 ? { month, year } : null
}

function readWorker(text: string): WorkerKind | null {
  const isEmployee = /employ[ée](?:e?s?)(?!\p{L}|ur)|bediende/iu.test(text)
  const isWorker = /ouvri(?:er|ère)s?(?!\p{L})|arbeider/iu.test(text)
  return isEmployee === isWorker ? null : isEmployee ? "employee" : "worker"
}

const textOf = (pages: PlacedText[][]) => pages.flat().map((item) => item.text).join(" ")

/** Null when these pages are not a payslip of one month, or are a scan without text */
export function extractPayslip(source: PlacedText[][]): Payslip | null {
  const pages = cleanPages(source)
  const text = textOf(pages)
  if (YEARLY.test(text) || !TITLE.test(text) || !NAMES.taxable.test(text) || !NAMES.withheld.test(text)) return null
  const read = readAmounts(pages)
  const toAmount = (values: number[]): PayslipAmount =>
    values.length === 1 ? { value: values[0], candidates: [] } : { value: null, candidates: values.slice(0, 3) }
  return {
    month: null,
    year: null,
    ...readPeriod(text),
    worker: readWorker(text),
    amounts: {
      gross: toAmount(read.gross),
      taxable: toAmount(read.taxable),
      withheld: toAmount(read.withheld),
      contribution: toAmount(read.contribution),
    },
  }
}

/** A scan or a photo is read twice. Only what is the same both times is sure. */
export function extractScannedPayslip(first: PlacedText[][], second: PlacedText[][]): Payslip | null {
  const [a, b] = [extractPayslip(first), extractPayslip(second)]
  if (!a || !b) return null
  const agreed = <T,>(one: T | null, other: T | null) => (one !== null && other !== null && one !== other ? null : (one ?? other))
  const amounts = Object.fromEntries(
    IDS.map((id): [PayslipAmountId, PayslipAmount] => {
      const [one, other] = [a.amounts[id], b.amounts[id]]
      if (one.value !== null && one.value === other.value) return [id, one]
      const seen = [one.value, other.value, ...one.candidates, ...other.candidates].filter((value) => value !== null)
      return [id, { value: null, candidates: [...new Set(seen)].slice(0, 3) }]
    }),
  ) as Payslip["amounts"]
  return { month: agreed(a.month, b.month), year: agreed(a.year, b.year), worker: agreed(a.worker, b.worker), amounts }
}
