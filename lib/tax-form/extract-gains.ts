import { cleanPages, type PlacedText } from "./extract"
import { amountsOf, textOf, toLines, usesPoints, type Line, type Placed } from "./lines"

/*
 * Reads the gains and losses on a yearly statement of a bank, a broker or a crypto platform, in the browser.
 * There is no official layout: totals are found by their name, or added up from the column of a table. What
 * does not add up is left empty for the person to fill in. Every amount is shown to them before it counts.
 */

export interface GainsPaper {
  year: number | null
  /** Null when it was not found, or not read with certainty */
  up: number | null
  down: number | null
  held: number | null
  /** False when some amounts contradict each other, or none was found */
  isSure: boolean
  /** Amounts in dollars, for example, still have to be converted */
  hasOtherCurrency: boolean
}

type AmountId = "net" | "tax" | "held" | "up" | "down"

/** In this order: "taxe sur les plus-values" is not a gain, and "plus/moins-values" is one signed amount */
const NAMES: [AmountId, RegExp][] = [
  [
    "held",
    /(?:taxe|imp[ôo]t|pr[ée]compte|belasting|voorheffing|tax)(?!\p{L})[^\d]{0,60}?(?:retenue?s?|pr[ée]lev[ée]e?s?|ingehouden|withheld)(?!\p{L})(?:\s+(?:sur|op|on)\s+(?:\p{L}+\s+)?(?:plus[-\s]values?|meerwaarden?|gains?))?|(?:retenue|ingehouden|withheld)\s+(?:fiscale|(?:meerwaarde)?belasting|voorheffing|tax)(?!\p{L})|ingehouden\s+meerwaardebelasting/giu,
  ],
  [
    "tax",
    /(?:taxe|imp[ôo]t)\s+sur\s+(?:la|les)\s+plus[-\s]values?|meerwaardebelasting|belasting\s+op\s+(?:de\s+)?meerwaarden?|capital\s+gains?\s+tax/giu,
  ],
  [
    "net",
    /(?:plus|meer)[-\s]*(?:values?|waarden?)?\s*(?:\/|et|en|ou|of|&|-)\s*(?:moins|minder)[-\s]*(?:values?|waarden?)|gains?\s*(?:\/|et|ou)\s*pertes?|winst\s*(?:\/|en|of)\s*verlies|(?:profit|gain)s?\s*(?:\/|and|or|&)\s*loss(?:es)?|r[ée]sultat\s+(?:net|r[ée]alis[ée])|(?:gains?|plus[-\s]values?)\s+nets?(?:tes?)?(?!\p{L})|netto\s*(?:meerwaarden?|winst|resultaat)|gerealiseerd\s+resultaat|net\s+(?:gains?|profit)/giu,
  ],
  ["down", /moins[-\s]values?|(?<!\p{L})pertes?(?!\p{L})|minderwaarden?|verlies(?!\p{L})|verliezen|(?<!\p{L})loss(?:es)?(?!\p{L})/giu],
  ["up", /plus[-\s]values?|(?<!\p{L})gains?(?!\p{L})|meerwaarden?|(?<!\p{L})winst(?:en)?(?!\p{L})|(?<!\p{L})profits?(?!\p{L})/giu],
]

/** Not sold yet, only a part of the gain, or another tax or income */
const OTHER =
  /latent|non[\s-]r[ée]alis|niet[\s-]gerealiseerd|unreali[sz]ed|exon[ée]r|exempt|vrijgesteld|vrijstelling|imposable|belastbaar|taxable|cumul|dividend|coupon|int[ée]r[êe]t|(?<!\p{L})rente|mobilier|roerende|boursi[èe]re|beurstaks|(?<!\p{L})tob(?!\p{L})|op[ée]rations de bourse|report[ée]|overgedragen/iu
const SUBJECT = /plus[-\s]values?|meerwaard|capital\s+gains?|(?:gains?|pertes?|r[ée]sultat|winst|verlies|resultaat).{0,30}(?:r[ée]alis|gerealiseerd)|reali[sz]ed\s+(?:gain|profit|p)/iu
const TOTAL = /^\s*(?:grand\s+|algemeen\s+)?(?:total|totaal|totaux)/i
const SUBTOTAL = /sous[-\s]total|sub[-\s]?tota/i
const OTHER_CURRENCY = /(?<!\p{L})(?:USD|GBP|CHF)(?!\p{L})|[$£]/u

interface Name {
  id: AmountId
  start: number
  end: number
}

/** Every name in this text. Inside "taxe retenue sur les plus-values", the gain is not a name of its own. */
function namesOf(text: string): Name[] {
  const names: Name[] = []
  for (const [id, pattern] of NAMES) {
    for (const match of text.matchAll(pattern)) {
      const name = { id, start: match.index, end: match.index + match[0].length }
      if (!names.some(({ start, end }) => name.start < end && name.end > start)) names.push(name)
    }
  }
  return names.sort((a, b) => a.start - b.start)
}

interface Column {
  id: AmountId | null
  left: number
  right: number
}

/** The titles of a table that has a column with gains, or null when this line is something else */
function columnsOf(line: Line): Column[] | null {
  const columns = [...line.text.matchAll(/\S+(?: \S+)*/g)].map((match) => ({
    id: OTHER.test(match[0]) ? null : (namesOf(match[0])[0]?.id ?? null),
    left: line.xAt(match.index),
    right: line.xAt(match.index + match[0].length - 1),
  }))
  return columns.length > 2 && columns.some(({ id }) => id) ? columns : null
}

/** Amounts are printed under the left side, the middle or the right side of their title */
function columnFor({ left, right }: Placed, columns: Column[]): Column {
  const distance = (column: Column) =>
    Math.min(Math.abs(column.left - left), Math.abs(column.right - right), Math.abs(column.left + column.right - left - right) / 2)
  return columns.reduce((best, column) => (distance(column) < distance(best) ? column : best))
}

const cents = (amount: number) => Math.round(amount * 100) / 100
const signed = ({ value, isNegative }: Placed) => (isNegative ? -value : value)
const sum = (amounts: number[]) => cents(amounts.reduce((all, amount) => all + amount, 0))

/** The rows of a table, column by column */
class Table {
  private rows: { id: AmountId; amount: number; isTotal: boolean }[] = []

  add(line: Line, amounts: Placed[], columns: Column[]) {
    if (SUBTOTAL.test(line.text)) return
    const isTotal = TOTAL.test(line.text)
    for (const amount of amounts) {
      const { id } = columnFor(amount, columns)
      if (id) this.rows.push({ id, amount: signed(amount), isTotal })
    }
  }

  private amounts = (id: AmountId, isTotal: boolean) =>
    this.rows.filter((row) => row.id === id && row.isTotal === isTotal).map(({ amount }) => amount)

  /** Several values when the total of the statement is not the sum of its rows */
  valuesOf(id: AmountId): number[] {
    const [totals, details] = [this.amounts(id, true), this.amounts(id, false)]
    if (details.length === 0) return [...new Set(totals)]
    const added = sum(details)
    return totals.length === 0 || totals.includes(added) || sum(totals) === added ? [added] : [added, ...totals]
  }

  /** The gains and the losses in one column with plus and minus */
  split() {
    const details = this.amounts("net", false)
    return details.length > 0 && this.valuesOf("net").length === 1
      ? { up: sum(details.filter((amount) => amount > 0)), down: -sum(details.filter((amount) => amount < 0)) }
      : null
  }
}

const YEAR = /(?<!\p{L})(?:ann[ée]e|annuel|jaar(?:overzicht)?|year|revenus|inkomsten)\s*:?\s*(20\d\d)(?!\d)/giu
const PERIOD = /\d{2}[/.-]\d{2}[/.-](20\d\d)\s*(?:au|à|-|–|tot|t\/m|to)\s*\d{2}[/.-]\d{2}[/.-](20\d\d)/gi

function readYear(text: string): number | null {
  const years = new Set([
    ...[...text.matchAll(PERIOD)].filter(([, from, to]) => from === to).map(([, from]) => Number(from)),
    ...[...text.matchAll(YEAR)].map(([, year]) => Number(year)),
  ])
  return years.size === 1 ? [...years][0] : null
}

/** Null when these pages say nothing about sold investments, or are a scan without text */
export function extractGains(source: PlacedText[][]): GainsPaper | null {
  const pages = cleanPages(source)
  const text = textOf(pages)
  if (!SUBJECT.test(text)) return null
  const hasPoints = usesPoints(text)
  const table = new Table()
  const named: { id: AmountId; amount: number; isTotal: boolean }[] = []
  for (const items of pages) {
    let columns: Column[] | null = null
    for (const line of toLines(items)) {
      const amounts = amountsOf(line, hasPoints)
      if (amounts.length === 0) {
        columns = columnsOf(line) ?? columns
        continue
      }
      const names = namesOf(line.text)
      // "Total des plus-values" can also be the last row of a table
      if (names.length === 0 || (columns && amounts.length > names.length)) {
        if (columns) table.add(line, amounts, columns)
        continue
      }
      if (OTHER.test(line.text)) continue
      names.forEach(({ id, end }, index) => {
        const next = names[index + 1]?.start ?? Infinity
        const beside = amounts.filter(({ start }) => start >= end && start < next)
        named.push(...beside.map((amount) => ({ id, amount: signed(amount), isTotal: /tota/i.test(line.text) })))
      })
    }
  }

  const valuesOf = (id: AmountId) => {
    const all = named.filter((name) => name.id === id)
    const totals = all.filter(({ isTotal }) => isTotal)
    const values = [...(totals.length ? totals : all).map(({ amount }) => amount), ...table.valuesOf(id)]
    return [...new Set(id === "net" ? values : values.map(Math.abs))]
  }
  const values = { up: valuesOf("up"), down: valuesOf("down"), held: valuesOf("held"), net: valuesOf("net") }
  const only = (found: number[]) => (found.length === 1 ? found[0] : null)
  const net = only(values.net)
  let [up, down] = [only(values.up), only(values.down)]
  let isSure = Object.values(values).every((found) => found.length <= 1)

  const split = table.split()
  if (values.up.length === 0 && values.down.length === 0 && net !== null) {
    ;[up, down] = split ? [split.up, split.down] : [Math.max(0, net), Math.max(0, -net)]
  } else if (net !== null) {
    if (up !== null && values.down.length === 0) down = cents(up - net)
    if (down !== null && values.up.length === 0) up = cents(net + down)
    if (up === null || down === null || up < 0 || down < 0 || cents(up - down) !== net) {
      ;[up, down, isSure] = [null, null, false]
    }
  }
  const held = only(values.held)
  // A tax that is named without saying that the bank withheld it
  if (values.held.length === 0 && valuesOf("tax").some((tax) => tax > 0)) isSure = false
  if (up === null && down === null) isSure = false
  return { year: readYear(text), up, down, held, isSure, hasOtherCurrency: OTHER_CURRENCY.test(text) }
}

/** A scan or a photo is read twice. Only what is the same both times is sure. */
export function extractScannedGains(first: PlacedText[][], second: PlacedText[][]): GainsPaper | null {
  const [a, b] = [extractGains(first), extractGains(second)]
  if (!a || !b) return null
  const isSameGain = a.up === b.up && a.down === b.down
  return {
    year: a.year === b.year ? a.year : null,
    up: isSameGain ? a.up : null,
    down: isSameGain ? a.down : null,
    held: a.held === b.held ? a.held : null,
    isSure: a.isSure && b.isSure && isSameGain && a.held === b.held,
    hasOtherCurrency: a.hasOtherCurrency || b.hasOtherCurrency,
  }
}
