import type { ReactNode } from "react"
import { CalendarClock, Check, Search } from "lucide-react"
import type { AdvantageGroup } from "@/lib/advantage-groups"
import { cn } from "@/lib/utils"

/** Green for what is done, orange for what is to check, grey for what can wait */
const KINDS = {
  counted: { Icon: Check, color: "bg-accent/15 text-primary" },
  now: { Icon: Search, color: "bg-amber-500/15 text-amber-800" },
  later: { Icon: CalendarClock, color: "bg-muted text-foreground" },
}

interface AdvantageSectionProps {
  kind: keyof typeof KINDS
  group: AdvantageGroup
  children: ReactNode
}

/** One group of advantages, with its total next to its name */
export function AdvantageSection({ kind, group, children }: AdvantageSectionProps) {
  const { Icon, color } = KINDS[kind]
  return (
    <section className="rounded-2xl border border-border bg-card px-5 pt-5 shadow-sm sm:px-6">
      <div className="flex items-start gap-4 pb-5 sm:items-center">
        <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", color)}>
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div>
            <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">
              {group.label}
            </h2>
            <p className="text-sm text-muted-foreground">{group.text}</p>
          </div>
          <span className="font-[family-name:var(--font-heading)] text-lg font-bold whitespace-nowrap text-card-foreground">
            {group.value}
          </span>
        </div>
      </div>
      <div className="border-t border-border">{children}</div>
    </section>
  )
}
