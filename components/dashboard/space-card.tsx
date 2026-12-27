import type { ReactNode } from "react"

interface SpaceCardProps {
  title: string
  /** Buttons at the bottom, on one line with those of the block next to it */
  footer?: ReactNode
  children: ReactNode
}

/** One block of the page "Mon espace". It is as high as the block next to it. */
export const SpaceCard = ({ title, footer, children }: SpaceCardProps) => (
  <section className="flex h-full flex-col rounded-2xl border border-border bg-card p-6 shadow-sm">
    <h2 className="mb-5 font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">{title}</h2>
    {children}
    {footer && <div className="mt-auto flex flex-wrap gap-2 pt-6">{footer}</div>}
  </section>
)

/** The rows of a block, with a thin line between them */
export const SpaceList = ({ children }: { children: ReactNode }) => (
  <ul className="flex flex-col divide-y divide-border">{children}</ul>
)

interface SpaceRowProps {
  title: ReactNode
  /** The state or the explanation, below the title */
  status: ReactNode
  /** Buttons on the right */
  children?: ReactNode
}

export const SpaceRow = ({ title, status, children }: SpaceRowProps) => (
  <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4 first:pt-0 last:pb-0">
    <div className="min-w-0 flex-1 basis-44">
      <div className="text-sm font-medium text-card-foreground">{title}</div>
      <div className="mt-0.5 text-xs text-muted-foreground">{status}</div>
    </div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </li>
)
