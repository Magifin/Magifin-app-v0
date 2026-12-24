/**
 * Reads an amount typed the Belgian way: "45.000", "45 000,50", "12,34" or "12.34".
 * A single separator followed by exactly three digits separates thousands.
 * Returns undefined when the text is empty or is not an amount.
 */
export function parseAmount(text: string): number | undefined {
  let clean = text.replace(/[\s\u00A0\u202F€]/g, "")
  if (!/^\d[\d.,]*$|^[.,]\d+$/.test(clean)) return undefined
  const decimalAt = Math.max(clean.lastIndexOf(","), clean.lastIndexOf("."))
  if (decimalAt >= 0) {
    const separators = clean.replace(/\d/g, "")
    const digitsAfter = clean.length - decimalAt - 1
    const mixed = separators.includes(",") && separators.includes(".")
    const thousandsOnly = !mixed && (separators.length > 1 || (digitsAfter === 3 && decimalAt > 0))
    clean = thousandsOnly
      ? clean.replace(/[.,]/g, "")
      : `${clean.slice(0, decimalAt).replace(/[.,]/g, "") || "0"}.${clean.slice(decimalAt + 1)}`
  }
  const value = Number(clean)
  return Number.isFinite(value) ? Math.round(value * 100) / 100 : undefined
}

/** "45 000,50": shows how the typed amount was understood */
export function formatAmount(value: number): string {
  return value.toLocaleString("fr-FR", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  })
}
