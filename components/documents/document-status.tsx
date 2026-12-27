import { CheckCircle2, CircleAlert, CircleDashed, FileCheck2, PencilLine } from "lucide-react"
import type { DocumentState } from "@/lib/dashboard-items"
import { cn } from "@/lib/utils"

/** The tax return and the proofs hold no single amount, so they say in words how far they are. "read": without the file. */
type Status = DocumentState | "absent" | "ready" | "read"

const STATUS: Record<Status, { icon: typeof CircleAlert; label: string }> = {
  missing: { icon: CircleAlert, label: "Montant manquant" },
  typed: { icon: PencilLine, label: "Montant saisi par vous" },
  certificate: { icon: FileCheck2, label: "Fiche ajoutée" },
  return: { icon: FileCheck2, label: "Repris de votre déclaration" },
  filled: { icon: CheckCircle2, label: "Montant déjà rempli" },
  read: { icon: CheckCircle2, label: "Montants repris" },
  absent: { icon: CircleDashed, label: "Pas encore ajouté" },
  ready: { icon: CheckCircle2, label: "Prêt" },
}

/** Whether the amount of a paper is known, and where it comes from */
export function DocumentStatus({ state, label, className }: { state: Status; label?: string; className?: string }) {
  const { icon: Icon, label: usualLabel } = STATUS[state]
  const isMissing = state === "missing"
  const isAdded = state === "certificate" || state === "return" || state === "ready"
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-sm font-medium",
        isMissing ? "text-amber-800" : isAdded ? "text-primary" : "text-muted-foreground",
        className,
      )}
    >
      <Icon className={cn("h-4 w-4 shrink-0", isMissing && "text-amber-600")} aria-hidden />
      {label ?? usualLabel}
    </span>
  )
}
