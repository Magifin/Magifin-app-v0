import type { ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

interface FoldProps {
  title: ReactNode
  /** Shown on the right, for example an amount */
  aside?: ReactNode
  defaultOpen?: boolean
  className?: string
  children: ReactNode
}

/** One line that opens on a click. Works before the page is interactive. */
export function Fold({ title, aside, defaultOpen, className, children }: FoldProps) {
  return (
    <details open={defaultOpen} className={cn("group", className)}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-4 py-3 focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 font-semibold text-card-foreground">{title}</span>
        {aside}
        <ChevronDown
          aria-hidden
          className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
        />
      </summary>
      {children}
    </details>
  )
}
