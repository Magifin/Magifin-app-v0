import { BOX, COUNT_CODES } from "./fields"

export interface TaxFormCodes {
  /** 2027 is the income of 2026. Null when the document does not say. */
  filingYear: number | null
  region: "Wallonie" | "Bruxelles" | "Flandre" | null
  /** A ticked box is 1 */
  values: Map<number, number>
  /** Found, but with a wrong check number or with two different amounts. Never used. */
  unsure: number[]
}

const BOXES = new Set<number>(Object.values(BOX))
/** The code, its two check digits when they are printed, and not a piece of a date or an amount */
const CODE = /(?<![\d.,/-])([1-4]\d{3})(?:-(\d{2}))?(?![\d/-]|[.,]\d)/g
/** Dots and spaces between a code and its value */
const GAP = String.raw`^[\s.:…_|]*`
const AMOUNT = new RegExp(GAP + String.raw`(\d{1,3}(?:[. ]\d{3})+|\d+),(\d{2})(?![\d-])`)
const COUNT = new RegExp(GAP + String.raw`(\d{1,3})(?![\d.,)/-])`)
const TICK = new RegExp(GAP + String.raw`(?:[xX☒☑✓✔](?![a-zà-ÿ])|1(?![\d.,)/-]))`)

/** The form protects each code: 1250 is printed as 1250-11, because 97 - (1250 mod 97) is 11 */
export const checkDigits = (code: number) => 97 - (code % 97)

function readValue(code: number, after: string): number | null {
  if (BOXES.has(code)) return TICK.test(after) ? 1 : null
  if (COUNT_CODES.has(code)) {
    const count = after.match(COUNT)
    return count && Number(count[1])
  }
  // An amount without cents could be the number of the next line, or another code
  const amount = after.match(AMOUNT)
  return amount && Number(`${amount[1].replace(/[. ]/g, "")}.${amount[2]}`)
}

/** Finds the codes and their values in the text of a tax return */
export function readTaxFormCodes(source: string): TaxFormCodes {
  const text = source.replace(/[\u00a0\u202f]/g, " ")
  const found = [...text.matchAll(CODE)].map((match) => ({
    code: Number(match[1]),
    check: match[2],
    after: text.slice(match.index + match[0].length, match.index + match[0].length + 200),
  }))
  // Where check digits are printed, a number without them is a year or an amount, not a code
  const isPrinted = found.some(({ code, check }) => check && Number(check) === checkDigits(code))

  const values = new Map<number, number>()
  const unsure = new Set<number>()
  for (const { code, check, after } of found) {
    if (isPrinted && !check) continue
    const value = readValue(code, after)
    if (value === null) continue
    const isWrong = check !== undefined && Number(check) !== checkDigits(code)
    if (isWrong || (values.has(code) && values.get(code) !== value)) unsure.add(code)
    else values.set(code, value)
  }
  for (const code of unsure) values.delete(code)

  const year = text.match(/exercice\s+d.imposition\s+(20\d\d)/i)
  const region = text.match(/région\s+(wallonne|flamande|de\s+bruxelles)/i)?.[1].toLowerCase()
  return {
    filingYear: year ? Number(year[1]) : null,
    region: !region ? null : region === "wallonne" ? "Wallonie" : region === "flamande" ? "Flandre" : "Bruxelles",
    values,
    unsure: [...unsure],
  }
}
