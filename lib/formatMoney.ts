/** "45 000 €": whole euros */
export function formatMoney(amount: number): string {
  return `${Math.round(amount).toLocaleString("fr-FR")}\u00A0€`
}
