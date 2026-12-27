import type { TaxReport } from "@/lib/fiscal/belgium/report-types"
import { formatCents, formatMoney } from "@/lib/formatMoney"
import type { SavingItem } from "@/lib/optimisations"

/** The same colour for the same group on every page */
export const ADVANTAGE_COLORS = { counted: "bg-primary", now: "bg-possible", later: "bg-possible" }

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
  /** The amount or the share as text. Empty when there is nothing to show. */
  value: string
  /** What the value is a share of */
  unit?: string
  /** The most that is possible, and not a sum that is certain */
  isMaximum?: boolean
}

const countText = (n: number) => `${n} avantage${n > 1 ? "s" : ""}`
function possible(max: number, rate = 0): Pick<AdvantageGroup, "value" | "unit" | "isMaximum"> {
  if (max >= 1) return { value: formatMoney(Math.floor(max)), isMaximum: true }
  const percent = Math.floor(rate * 100)
  return percent > 0
    ? { value: `${percent}\u00A0%`, unit: "de vos dépenses", isMaximum: true }
    : { value: "", unit: "selon vos dépenses" }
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
      ...possible(now.max, now.rate),
    },
    later: {
      label: `Optimiser votre déclaration ${later.filingYear}`,
      count: laterCount,
      text: `${countText(laterCount)} à préparer avant le 31 décembre ${later.payBefore}`,
      titles: laterTitles,
      amount: later.max,
      ...possible(later.max),
    },
  }
}
