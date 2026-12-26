import { CheckCircle2, CircleAlert, FileCheck2, PencilLine } from "lucide-react"
import type { DocumentState } from "@/lib/dashboard-items"
import { cn } from "@/lib/utils"

const STATUS: Record<DocumentState, { icon: typeof CircleAlert; label: string }> = {
  missing: { icon: CircleAlert, label: "Montant manquant" },
  typed: { icon: PencilLine, label: "Montant saisi par vous" },
  certificate: { icon: FileCheck2, label: "Fiche ajoutée" },
  return: { icon: FileCheck2, label: "Repris de votre déclaration" },
  filled: { icon: CheckCircle2, label: "Montant déjà rempli" },
}

/** Whether the amount of a paper is known, and where it comes from */
export function DocumentStatus({ state, className }: { state: DocumentState; className?: string }) {
  const { icon: Icon, label } = STATUS[state]
  const isMissing = state === "missing"
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-sm font-medium",
        isMissing ? "text-amber-800" : "text-foreground",
        className,
      )}
    >
      <Icon className={cn("h-4 w-4 shrink-0", isMissing ? "text-amber-600" : "text-accent")} aria-hidden />
      {label}
    </span>
  )
}
