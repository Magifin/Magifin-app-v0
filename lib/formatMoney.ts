/** "45 000,50 €": for a calculation, where the lines must add up */
export function formatCents(amount: number): string {
  const text = Math.abs(amount).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${text}\u00A0€`
}

/** "45 000 €": whole euros */
export function formatMoney(amount: number): string {
  return `${Math.round(amount).toLocaleString("fr-FR")}\u00A0€`
}
