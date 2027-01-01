import type { ReactNode } from "react"
import { Check, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

interface TopicCardProps {
  /** Lets a link open the page at this card */
  id?: string
  icon: LucideIcon
  label: string
  description: string
  isOn: boolean
  onToggle: () => void
  /** Chosen, but still without an amount: "Suivant" stops here */
  isEmpty?: boolean
  /** Over the whole line, above the others */
  isWide?: boolean
  /** The amounts, once the card is chosen */
  children?: ReactNode
}

/** One of several things that can apply. Choosing it opens its amounts in the same card. */
export function TopicCard({ id, icon: Icon, label, description, isOn, onToggle, isEmpty, isWide, children }: TopicCardProps) {
  const isOpen = isOn && Boolean(children)
  return (
    <section
      id={id}
      data-open-question={isEmpty || undefined}
      className={cn(
        "rounded-2xl border-2 bg-card transition-colors",
        isOn ? "border-primary" : "border-border hover:border-primary/40",
        (isOpen || isWide) && "sm:col-span-2",
      )}
    >
      <button
        type="button"
        aria-pressed={isOn}
        onClick={onToggle}
        className={cn("flex w-full cursor-pointer items-center gap-4 rounded-2xl p-4 text-left", !isOpen && "h-full")}
      >
        <span
          className={cn(
            "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-colors",
            isOn ? "bg-primary text-primary-foreground" : "bg-accent/15 text-primary",
          )}
        >
          <Icon className="h-6 w-6" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-foreground">{label}</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>
        </span>
        <span
          aria-hidden
          className={cn(
            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
            isOn ? "border-primary bg-primary text-primary-foreground" : "border-border",
          )}
        >
          {isOn && <Check className="h-3 w-3" strokeWidth={3} />}
        </span>
      </button>
      {isOpen && <div className="px-4 pb-5 sm:pl-20">{children}</div>}
    </section>
  )
}
