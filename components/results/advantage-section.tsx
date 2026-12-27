"use client"

import { useEffect, useRef, type ReactNode } from "react"
import { CalendarClock, Check, Search, type LucideIcon } from "lucide-react"
import type { AdvantageGroup, AdvantageKind } from "@/lib/advantage-groups"
import { cn } from "@/lib/utils"

/** Green for what is done, orange for what is to check, grey for what can wait */
const KINDS: Record<AdvantageKind, { Icon: LucideIcon; color: string }> = {
  counted: { Icon: Check, color: "bg-accent/15 text-primary" },
  now: { Icon: Search, color: "bg-amber-500/15 text-amber-800" },
  later: { Icon: CalendarClock, color: "bg-muted text-foreground" },
}

export function AdvantageIcon({ kind, className }: { kind: AdvantageKind; className?: string }) {
  const { Icon, color } = KINDS[kind]
  return (
    <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", color, className)}>
      <Icon className="h-5 w-5" aria-hidden />
    </span>
  )
}

/** Where the group is on the page, for a link that opens it directly */
export const advantageAnchor = (kind: AdvantageKind) => `avantages-${kind}`

interface AdvantageSectionProps {
  kind: AdvantageKind
  group: AdvantageGroup
  children: ReactNode
}

/** One group of advantages, with its total next to its name */
export function AdvantageSection({ kind, group, children }: AdvantageSectionProps) {
  const id = advantageAnchor(kind)
  const section = useRef<HTMLElement>(null)
  // The group is only there after the calculation, too late for the browser to go to it
  useEffect(() => {
    if (window.location.hash === `#${id}`) section.current?.scrollIntoView({ block: "center" })
  }, [id])
  return (
    <section ref={section} id={id} className="rounded-2xl border border-border bg-card px-5 pt-5 shadow-sm sm:px-6">
      <div className="flex items-start gap-4 pb-5 sm:items-center">
        <AdvantageIcon kind={kind} />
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
