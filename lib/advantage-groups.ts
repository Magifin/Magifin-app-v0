import type { TaxReport } from "@/lib/fiscal/belgium/report-types"
import { formatCents, formatMoney } from "@/lib/formatMoney"
import type { SavingItem } from "@/lib/optimisations"

/** The same colour for the same group on every page */
export const ADVANTAGE_COLORS = { counted: "bg-primary", now: "bg-amber-400", later: "bg-later" }

/** Already in the result, still possible for this declaration, and to do for the next one */
export type AdvantageKind = "counted" | "now" | "later"

export interface AdvantageGroup {
  label: string
  count: number
  /** How many, and for which declaration */
  text: string
  /** The names of the advantages this person may see */
  titles: string[]
  amount: number
  /** The amount in words. Empty when there is nothing in the group. */
  value: string
}

const countText = (n: number) => `${n} avantage${n > 1 ? "s" : ""}`
const possible = (max: number, rate = 0) => {
  if (max >= 1) return `jusqu'à ${formatMoney(Math.floor(max))}`
  const percent = Math.floor(rate * 100)
  return percent > 0 ? `jusqu'à ${percent}\u00A0% de vos dépenses` : "selon vos dépenses"
}

/**
 * The advantages in three groups. The first result, "Mon espace" and the tab "Avantages" all use these, so that
 * the names, the counts and the amounts are always the same. A visitor gets no names.
 */
export function getAdvantageGroups(
  { summary, opportunities, hiddenCount }: TaxReport,
  savings: SavingItem[],
  taxYear: number,
): Record<AdvantageKind, AdvantageGroup> {
  const { now, later } = summary
  const titlesOf = (when: "now" | "later") =>
    opportunities.filter((item) => item.when === when).map(({ title }) => title)
  const [nowTitles, laterTitles] = [titlesOf("now"), titlesOf("later")]
  const laterCount = laterTitles.length + hiddenCount
  const total = summary.fromDocuments + summary.fromAnswers
  return {
    counted: {
      label: "Déjà comptés",
      count: savings.length,
      text: `${countText(savings.length)} dans votre résultat`,
      titles: savings.map(({ title }) => title),
      amount: total,
      value: formatCents(total),
    },
    now: {
      label: "Encore possibles",
      count: now.count,
      text: `${countText(now.count)} à vérifier pour votre déclaration ${taxYear}`,
      titles: nowTitles,
      amount: now.max,
      value: now.count > 0 ? possible(now.max, now.rate) : "",
    },
    later: {
      label: `Optimiser votre déclaration ${later.filingYear}`,
      count: laterCount,
      text: `${countText(laterCount)} à préparer avant le 31 décembre ${later.payBefore}`,
      titles: laterTitles,
      amount: later.max,
      value: laterCount > 0 ? possible(later.max) : "",
    },
  }
}
