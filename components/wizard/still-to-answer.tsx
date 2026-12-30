import type { ReactNode } from "react"
import { CircleAlert } from "lucide-react"

/** One line that says why "Suivant" stopped */
export function StillToAnswer({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="mt-3 flex items-start gap-2 text-sm text-amber-800">
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
      <span>{children}</span>
    </p>
  )
}
