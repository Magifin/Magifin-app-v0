"use client"

import { useEffect, useRef, type ReactNode } from "react"
import { CalendarClock, Check, Search } from "lucide-react"
import { IconCircle } from "@/components/ui/icon-circle"
import type { AdvantageGroup, AdvantageKind } from "@/lib/advantage-groups"
import { cn } from "@/lib/utils"

const ICONS = {
  counted: { icon: Check, tone: "done" },
  now: { icon: Search, tone: "possible" },
  later: { icon: CalendarClock, tone: "possible" },
} as const

export const AdvantageIcon = ({ kind, className }: { kind: AdvantageKind; className?: string }) => (
  <IconCircle {...ICONS[kind]} className={className} />
)

/** What the group is worth. The words around the number are small, so that the numbers stand under each other. */
export const AdvantageValue = ({ group, className }: { group: AdvantageGroup; className?: string }) => (
  <span className="shrink-0 text-right">
    {group.isMaximum && <span className="text-xs text-muted-foreground">jusqu&apos;à </span>}
    <span className={cn("font-[family-name:var(--font-heading)] font-bold whitespace-nowrap text-card-foreground", className)}>
      {group.value}
    </span>
    {group.unit && <span className="block text-xs text-muted-foreground">{group.unit}</span>}
  </span>
)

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
          <AdvantageValue group={group} className="text-lg" />
        </div>
      </div>
      <div className="border-t border-border">{children}</div>
    </section>
  )
}
