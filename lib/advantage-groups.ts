import type { TaxReport } from "@/lib/fiscal/belgium/report-types"
import { formatCents, formatMoney } from "@/lib/formatMoney"
import type { SavingItem } from "@/lib/optimisations"

export interface AdvantageGroup {
  label: string
  count: number
  /** How many, and for which declaration */
  text: string
  amount: number
  /** The amount in words. Empty when there is nothing in the group. */
  value: string
}

const countText = (n: number) => `${n} avantage${n > 1 ? "s" : ""}`
const possible = (max: number) => (max >= 1 ? `jusqu'à ${formatMoney(Math.floor(max))}` : "selon vos dépenses")

/**
 * The advantages in three groups, for someone with an account. "Mon espace" and the tab "Avantages" both
 * use these, so that the names, the counts and the amounts are always the same.
 */
export function getAdvantageGroups(
  { summary, opportunities, hiddenCount }: TaxReport,
  savings: SavingItem[],
  taxYear: number,
): Record<"counted" | "now" | "later", AdvantageGroup> {
  const { now, later } = summary
  const countOf = (when: "now" | "later") => opportunities.filter((item) => item.when === when).length
  const total = savings.reduce((sum, { amount }) => sum + amount, 0)
  const group = (label: string, count: number, forYear: number, max: number): AdvantageGroup => ({
    label,
    count,
    text: `${countText(count)} pour votre déclaration ${forYear}`,
    amount: max,
    value: count > 0 ? possible(max) : "",
  })
  return {
    counted: {
      label: "Déjà comptés",
      count: savings.length,
      text: `${countText(savings.length)} dans votre résultat`,
      amount: total,
      value: formatCents(total),
    },
    now: group("Encore possibles", countOf("now"), taxYear, now.max),
    later: group(
      `Possibles avant le 31 décembre ${later.payBefore}`,
      countOf("later") + hiddenCount,
      later.filingYear,
      later.max,
    ),
  }
}
