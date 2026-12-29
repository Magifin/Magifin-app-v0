import { AMOUNT, parseBelgianAmount, type PlacedText } from "./extract"

/* Lines of text and the amounts on them, for documents without codes */

export interface Line {
  text: string
  /** Position of the text at this character */
  xAt: (index: number) => number
}

const SAME_LINE = 3

/** Pieces of text next to each other become one line, because some payslips place every word apart */
export function toLines(items: PlacedText[]): Line[] {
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

export interface Placed {
  value: number
  /** Printed with a minus or between brackets */
  isNegative: boolean
  start: number
  left: number
  right: number
}

/** Some programs print "2927.40" */
const POINT_AMOUNT = /(?<![\d.,])(?:\d{1,3}(?:[, ]\d{3})+|\d+)\.\d{2}(?![\d.,]|\s*%)/g

/** The minus can stand before the amount, before the euro sign, or after it. A dash after a word is no minus. */
const isNegative = (text: string, start: number, end: number) =>
  /(?:^|\s|€|EUR)[-−–]\s?(?:€\s?|EUR\s?)?$|\($/.test(text.slice(0, start)) || /^[-−](?!\d)/.test(text.slice(end))

/** Whether these pages write 1,234.56 instead of 1.234,56 */
export const usesPoints = (text: string) => (text.match(POINT_AMOUNT)?.length ?? 0) > (text.match(AMOUNT)?.length ?? 0)

export const textOf = (pages: PlacedText[][]) => pages.flat().map((item) => item.text).join(" ")

export const amountsOf = (line: Line, hasPoints: boolean): Placed[] =>
  [...line.text.matchAll(hasPoints ? POINT_AMOUNT : AMOUNT)].map((match) => ({
    value: hasPoints ? Number(match[0].replace(/[, ]/g, "")) : parseBelgianAmount(match[0]),
    isNegative: isNegative(line.text, match.index, match.index + match[0].length),
    start: match.index,
    left: line.xAt(match.index),
    right: line.xAt(match.index + match[0].length - 1),
  }))
