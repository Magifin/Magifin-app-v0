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
  /** A bonus or holiday pay that this payslip also shows, with its own tax, next to the salary */
  extra: PayslipExtra | null
}

export interface PayslipExtra {
  /** Null when the payslip does not say which payment it is */
  id: "holidayPay" | "bonus" | null
  taxable: number
  withheld: number
}

/** Names of the amounts, in French and in Dutch. A payslip follows the language of the employer. */
const NAMES: Record<PayslipAmountId, RegExp> = {
  gross: /\b(?:brut(?!e? imposable)e?|bruto(?! ?belast)(?:loon|wedde|bezoldiging)?)(?![\p{L}])/iu,
  taxable: /(?:imposable|belastbaar|belastbare)(?!\p{L})/iu,
  withheld: /pr[ée]compte(?:\s+prof\p{L}*\.?)?|bedrijfsvoorheffing/iu,
  contribution: /cot(?:is\p{L}*)?\.?\s+sp[ée]c\p{L}*\.?|bijzondere\s+(?:sociale\s+)?bijdrage|bijz\.\s*bijdr\p{L}*\.?/iu,
}
const IDS = Object.keys(NAMES) as PayslipAmountId[]

/** Amounts with nearly the same name, of a whole year, or that are only a part of it */
const OTHER_LINE =
  /cumul|gecumul|depuis le|annuel|jaar(?:lijks|totaal)|non[\s-]*imposable|niet[\s-]*belastbaar|exon[ée]r|vrijgesteld|r[ée]duction|vermindering|bonus|werkbonus|patronal|werkgever|avantage|voordeel|108\s*%/i

/** Payments that are not in every month, with a higher tax */
const BONUS = /prime\s+(?:de\s+)?fin\s+d.ann[ée]e|13\s*(?:e|[èe]me)\s+mois|treizi[èe]me\s+mois|eindejaarspremie|13\s*de\s+maand|dertiende\s+maand/i
const HOLIDAY_PAY = /(?:double\s+)?p[ée]cule(?!\s+simple)|dubbel\s+vakantiegeld/i
const EXTRA_LINE = new RegExp(`exceptionnel|exceptioneel|uitzonderlijk|sur\\s+prime|${BONUS.source}|${HOLIDAY_PAY.source}`, "i")
/** Columns next to the amount of the month */
const AMOUNT_COLUMN = /^(?:montant|bedrag|gains?|retenues?|total|totaal|mois|maand)/i
const OTHER_COLUMN = /cumul|annuel|jaar|%|taux|tarief|percent|unit[ée]|nombre|aantal|eenheid|jours|dagen|heures|uren|^base|^basis/i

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

/** Some programs print "2927.40" */
const POINT_AMOUNT = /(?<![\d.,])(?:\d{1,3}(?:[, ]\d{3})+|\d+)\.\d{2}(?![\d.,]|\s*%)/g

const amountsOf = (line: Line, hasPoints: boolean): Placed[] =>
  [...line.text.matchAll(hasPoints ? POINT_AMOUNT : AMOUNT)].map((match) => ({
    value: hasPoints ? Number(match[0].replace(/[, ]/g, "")) : parseBelgianAmount(match[0]),
    start: match.index,
    left: line.xAt(match.index),
    right: line.xAt(match.index + match[0].length - 1),
  }))

interface Title {
  text: string
  middle: number
}

/** The titles of a table with one amount per line, or null when this line is something else */
function titlesOf(line: Line, amounts: Placed[]): Title[] | null {
  if (amounts.length > 0) return null
  const titles = [...line.text.matchAll(/\S+(?: \S+)*/g)].map((match) => ({
    text: match[0],
    middle: (line.xAt(match.index) + line.xAt(match.index + match[0].length - 1)) / 2,
  }))
  const isTable = titles.length > 2 && titles.some(({ text }) => AMOUNT_COLUMN.test(text)) && namesOf(line).length === 0
  return isTable ? titles : null
}

/** Without the total of the year, a number of days or a percentage, which stand in their own column */
function inAmountColumn(amounts: Placed[], titles: Title[] | null): Placed[] {
  if (!titles) return amounts
  const own = amounts.filter(({ left, right }) => {
    const middle = (left + right) / 2
    const distance = (title: Title) => Math.abs(title.middle - middle)
    return !OTHER_COLUMN.test(titles.reduce((a, b) => (distance(b) < distance(a) ? b : a)).text)
  })
  return own.length > 0 ? own : amounts
}

/** Only the last amount of "2.952,50  46,44  1.371,14", where the first times the second is the third */
function withoutCalculation(amounts: Placed[]): Placed[] {
  const isResult = (result: Placed) =>
    amounts.some(
      (base) =>
        base.value > result.value &&
        amounts.some((rate) => rate.value < 100 && rate !== result && Math.abs((base.value * rate.value) / 100 - result.value) < 0.02),
    )
  const results = amounts.filter(isResult)
  return results.length > 0 ? results : amounts
}

/** Every name on this line, with the place where the next one starts */
function namesOf(line: Line) {
  const names = IDS.flatMap((id) =>
    [...line.text.matchAll(new RegExp(NAMES[id], "giu"))].map((match) => ({ id, start: match.index, end: match.index + match[0].length })),
  ).sort((a, b) => a.start - b.start)
  return names.map((name, index) => ({ ...name, next: names[index + 1]?.start ?? line.text.length }))
}

type Found = Record<PayslipAmountId, Set<number>>
const nothingFound = (): Found => ({ gross: new Set(), taxable: new Set(), withheld: new Set(), contribution: new Set() })

/** The amount a percentage was taken of is often printed on the same line */
function toLists(found: Found): Record<PayslipAmountId, number[]> {
  const without = (values: Set<number>, ...bases: Set<number>[]) =>
    [...values].filter((value) => !bases.some((base) => base.has(value)))
  const taxable = without(found.taxable, found.gross)
  return {
    gross: [...found.gross],
    taxable: taxable.length > 0 ? taxable : [...found.taxable],
    withheld: without(found.withheld, found.taxable, found.gross),
    contribution: without(found.contribution, found.taxable, found.gross),
  }
}

/** The amounts of the salary, and apart from them those of a bonus or holiday pay */
function readAmounts(pages: PlacedText[][]) {
  const text = textOf(pages)
  const hasPoints = (text.match(POINT_AMOUNT)?.length ?? 0) > (text.match(AMOUNT)?.length ?? 0)
  const salary = nothingFound()
  const extra = nothingFound()
  for (const items of pages) {
    const lines = toLines(items)
    let titles: Title[] | null = null
    lines.forEach((line, index) => {
      const all = amountsOf(line, hasPoints)
      titles = titlesOf(line, all) ?? titles
      const amounts = inAmountColumn(withoutCalculation(all), titles)
      const names = namesOf(line)
      if (amounts.length > 0 && OTHER_LINE.test(line.text)) return
      const below = lines[index + 1]
      const isExtra = EXTRA_LINE.test(line.text)
      if (isExtra && names.length === 0) amounts.forEach(({ value }) => extra.gross.add(value))
      for (const { id, start, end, next } of names) {
        const found = (isExtra ? extra : salary)[id]
        const beside = amounts.filter((amount) => amount.start >= end && amount.start < next)
        if (beside.length > 0) {
          beside.forEach(({ value }) => found.add(value))
          continue
        }
        // A row of titles, with the amounts on the row below
        const cell = [...line.text.matchAll(/\S+(?: \S+)*/g)].find((match) => match.index <= start && match.index + match[0].length > start)
        if (amounts.length > 0 || !below || namesOf(below).length > 0 || OTHER_LINE.test(cell?.[0] ?? "")) continue
        const [left, right] = [line.xAt(start), line.xAt(cell ? cell.index + cell[0].length - 1 : end - 1)]
        const limit = next < line.text.length ? line.xAt(next) : Infinity
        amountsOf(below, hasPoints)
          .filter((amount) => amount.right >= left && amount.left <= Math.max(right, left + 40) && amount.left < limit)
          .forEach(({ value }) => found.add(value))
      }
    })
  }
  return { salary: toLists(salary), extra: toLists(extra) }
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

const readExtraId = (text: string): PayslipExtra["id"] =>
  BONUS.test(text) === HOLIDAY_PAY.test(text) ? null : BONUS.test(text) ? "bonus" : "holidayPay"

const textOf = (pages: PlacedText[][]) => pages.flat().map((item) => item.text).join(" ")

/** Null when these pages are not a payslip of one month, or are a scan without text */
export function extractPayslip(source: PlacedText[][]): Payslip | null {
  const pages = cleanPages(source)
  const text = textOf(pages)
  if (YEARLY.test(text) || !TITLE.test(text) || !NAMES.taxable.test(text) || !NAMES.withheld.test(text)) return null
  const { salary, extra } = readAmounts(pages)
  const isBoth = salary.taxable.length > 0 && extra.taxable.length > 0
  // A payslip with only a bonus or holiday pay does not always say so on each line
  const either = (id: PayslipAmountId) => (salary[id].length > 0 || isBoth ? salary[id] : extra[id])
  const read = { gross: either("gross"), taxable: either("taxable"), withheld: either("withheld"), contribution: either("contribution") }
  if (isBoth && read.gross.length === 1 && extra.gross.length === 1) {
    // The total before tax then holds both payments: the person says what the usual salary is
    read.gross = [Math.round((read.gross[0] - extra.gross[0]) * 100) / 100, read.gross[0]].filter((value) => value > 0)
  }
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
    extra:
      isBoth && extra.taxable.length === 1 && extra.withheld.length === 1
        ? { id: readExtraId(text), taxable: extra.taxable[0], withheld: extra.withheld[0] }
        : null,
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
  const isSameExtra = a.extra?.taxable === b.extra?.taxable && a.extra?.withheld === b.extra?.withheld
  return {
    month: agreed(a.month, b.month),
    year: agreed(a.year, b.year),
    worker: agreed(a.worker, b.worker),
    amounts,
    extra: isSameExtra ? a.extra : null,
  }
}
