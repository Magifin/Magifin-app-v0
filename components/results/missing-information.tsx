import type { ReactNode } from "react"
import { CircleAlert, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { IncompleteItem } from "@/lib/optimisations"

interface MissingInformationProps {
  items: IncompleteItem[]
  /** The link or the button that opens the question. The content has its name for screen readers. */
  renderAdd: (item: IncompleteItem, content: ReactNode) => ReactNode
}

/** What a result still waits for, each with the way to fill it in */
export function MissingInformation({ items, renderAdd }: MissingInformationProps) {
  const plural = items.length > 1 ? "s" : ""
  return (
    <div className="mt-6">
      <h3 className="flex items-center gap-2 font-semibold text-amber-800">
        <CircleAlert className="h-5 w-5 shrink-0 text-amber-600" aria-hidden />
        Estimation, {items.length} information{plural} manquante{plural}
      </h3>
      <ul className="mt-3 divide-y divide-border border-y border-border">
        {items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-4 py-3">
            <div className="min-w-0">
              <p className="font-semibold text-foreground">{item.label}</p>
              <p className="text-sm text-muted-foreground">{item.reason}</p>
            </div>
            <Button asChild className="shrink-0">
              {renderAdd(
                item,
                <>
                  <Plus className="h-4 w-4" aria-hidden />
                  Ajouter
                  <span className="sr-only"> : {item.label}</span>
                </>,
              )}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}
