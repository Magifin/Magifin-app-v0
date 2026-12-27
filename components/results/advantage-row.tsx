import { AdvantageIcon, AdvantageValue } from "@/components/results/advantage-section"
import { ADVANTAGE_COLORS, type AdvantageGroup, type AdvantageKind } from "@/lib/advantage-groups"
import { cn } from "@/lib/utils"

interface AdvantageRowProps {
  kind: AdvantageKind
  group: AdvantageGroup
  text: string
  /** The highest amount of the groups that are shown together, for the length of the bar */
  longest: number
}

/** One group of advantages on one line, with a bar as long as its amount */
export const AdvantageRow = ({ kind, group, text, longest }: AdvantageRowProps) => (
  <>
    <AdvantageIcon kind={kind} className="h-10 w-10" />
    <span className="min-w-0 flex-1">
      <span className="flex items-baseline justify-between gap-x-4">
        <span className="text-sm font-semibold text-card-foreground">{group.label}</span>
        <AdvantageValue group={{ ...group, unit: undefined }} />
      </span>
      <span className="mt-0.5 flex items-baseline justify-between gap-x-4 text-xs text-muted-foreground">
        {text}
        {group.unit && <span className="shrink-0">{group.unit}</span>}
      </span>
      {group.amount >= 1 && (
        <span aria-hidden="true" className="mt-2 block h-2 rounded-full bg-muted">
          <span
            className={cn("block h-full min-w-2 rounded-full", ADVANTAGE_COLORS[kind])}
            style={{ width: `${(group.amount / longest) * 100}%` }}
          />
        </span>
      )}
    </span>
  </>
)
