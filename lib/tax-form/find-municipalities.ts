import { findMunicipality } from "@/lib/postal-places"
import { cleanPages, isOnLine, type PlacedText } from "./extract"

/** Not a piece of a date, an amount or a code such as "1250-11" */
const POSTAL_CODE = /(?<![\d.,/]|\d-)(\d{4})(?![\d.,/-])\s+(\p{L}[^\d]*)/gu
/** More than this is a list of places, not an address */
const MAX_FOUND = 3

/**
 * The municipalities of the addresses in a tax return. Runs in the browser: the address is not sent.
 * It can also be the address of the tax office or an old one, so the user always confirms it.
 */
export function findMunicipalities(pages: PlacedText[][]): string[] {
  const found = new Set<string>()
  for (const items of cleanPages(pages)) {
    for (const item of items) {
      if (!/\d{4}/.test(item.text)) continue
      const line = items
        .filter((other) => other.x >= item.x && isOnLine(other, item))
        .sort((a, b) => a.x - b.x)
        .map(({ text }) => text)
        .join(" ")
      for (const [, postal, following] of line.matchAll(POSTAL_CODE)) {
        const municipality = findMunicipality(postal, following)
        if (municipality) found.add(municipality)
      }
    }
  }
  return found.size > MAX_FOUND ? [] : [...found]
}
