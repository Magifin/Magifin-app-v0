import postalCodes from "@/lib/fiscal/belgium/data/postal-codes-wallonia.json"

/** INS code of the municipality, then postal code, then the villages with that code */
const PLACES: Record<string, Record<string, string[]>> = postalCodes.places

/** Bertogne joined Bastogne at the end of 2024. Only simulations from before this list still use its code. */
const MERGED = ["82005"]

/** "ST-REMY" must find "Saint-Rémy" */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(s)t(e?)\b/g, "$1aint$2")
    .trim()

export interface PlaceMatch<T> {
  municipality: T
  /** Why it was found, for example "4650 · Chaineux". Null when the name of the municipality says it all. */
  detail: string | null
}

/** Municipalities found by postal code, name or village. The closest one comes first. */
export function searchMunicipalities<T extends { ins_code: string; name: string }>(
  municipalities: T[],
  search: string,
): PlaceMatch<T>[] {
  const known = municipalities.filter(({ ins_code }) => !MERGED.includes(ins_code))
  const [, code = "", words = ""] = plain(search).match(/^(\d*)\s*(.*)$/) ?? []
  if (!code && !words) return known.map((municipality) => ({ municipality, detail: null }))

  const rank = (name: string) => {
    const at = plain(name).indexOf(words)
    return at === 0 ? 0 : at > 0 ? 1 : null
  }
  return known
    .flatMap((municipality) => {
      const codes = Object.entries(PLACES[municipality.ins_code] ?? {}).filter(([postal]) => postal.startsWith(code))
      if (code && !codes.length) return []
      const ofName = rank(municipality.name)
      if (words && ofName !== null) {
        return [{ municipality, detail: code ? codes.map(([postal]) => postal).join(", ") : null, rank: ofName * 2 }]
      }
      if (!words) {
        const isComplete = code.length === 4
        const villages = isComplete ? codes[0][1].filter((village) => plain(village) !== plain(municipality.name)) : []
        return [{ municipality, detail: [codes[0][0], ...(villages.length ? [villages.join(", ")] : [])].join(" · "), rank: 0 }]
      }
      const [best] = codes
        .flatMap(([postal, villages]) => villages.map((village) => ({ postal, village, rank: rank(village) })))
        .filter((place) => place.rank !== null)
        .sort((a, b) => a.rank! - b.rank!)
      return best ? [{ municipality, detail: `${best.postal} · ${best.village}`, rank: best.rank! * 2 + 1 }] : []
    })
    .sort((a, b) => a.rank - b.rank)
    .map(({ municipality, detail }) => ({ municipality, detail }))
}

/** "4650 HERVE" on a line of a document. Null when the code and the name do not belong together. */
export function findMunicipality(postal: string, following: string): string | null {
  const text = `${plain(following)} `
  const found = Object.entries(PLACES).find(([, codes]) =>
    codes[postal]?.some((village) => text.startsWith(`${plain(village)} `)),
  )
  return found?.[0] ?? null
}
