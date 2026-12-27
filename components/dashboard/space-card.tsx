import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface SpaceCardProps {
  title: string
  className?: string
  children: ReactNode
}

/** One block of the page "Mon espace" */
export const SpaceCard = ({ title, className, children }: SpaceCardProps) => (
  <section className={cn("rounded-2xl border border-border bg-card p-6 shadow-sm", className)}>
    <h2 className="mb-5 font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">{title}</h2>
    {children}
  </section>
)

interface SpaceRowProps {
  title: ReactNode
  /** The state or the explanation, below the title */
  status: ReactNode
  /** Buttons on the right */
  children?: ReactNode
}

export const SpaceRow = ({ title, status, children }: SpaceRowProps) => (
  <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
    <div className="min-w-0 flex-1 basis-44">
      <div className="text-sm font-medium text-card-foreground">{title}</div>
      <div className="mt-0.5 text-xs text-muted-foreground">{status}</div>
    </div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </li>
)
