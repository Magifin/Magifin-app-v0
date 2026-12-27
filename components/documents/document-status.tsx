import { CheckCircle2, CircleAlert, CircleDashed, FileCheck2, PencilLine } from "lucide-react"
import type { DocumentState } from "@/lib/dashboard-items"
import { cn } from "@/lib/utils"

/** The tax return and the proofs hold no single amount, so they say in words how far they are. "read": the file is not here. "kept": it is, but Magifin can't read it. */
type Status = DocumentState | "absent" | "ready" | "read" | "kept"

const STATUS: Record<Status, { icon: typeof CircleAlert; label: string }> = {
  missing: { icon: CircleAlert, label: "Montant manquant" },
  typed: { icon: PencilLine, label: "Montant saisi par vous" },
  certificate: { icon: FileCheck2, label: "Fiche ajoutée" },
  return: { icon: FileCheck2, label: "Repris de votre déclaration" },
  filled: { icon: CheckCircle2, label: "Montant déjà rempli" },
  read: { icon: CircleAlert, label: "Fiche à ajouter" },
  kept: { icon: FileCheck2, label: "Document ajouté" },
  absent: { icon: CircleDashed, label: "Pas encore ajouté" },
  ready: { icon: CheckCircle2, label: "Prêt" },
}

/** Whether the amount of a paper is known, and where it comes from. Orange: something to do. Green: done. Grey: optional. */
export function DocumentStatus({ state, label, className }: { state: Status; label?: string; className?: string }) {
  const { icon: Icon, label: usualLabel } = STATUS[state]
  const isToDo = state === "missing" || state === "read"
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-sm font-medium",
        isToDo ? "text-amber-800" : state === "absent" ? "text-muted-foreground" : "text-primary",
        className,
      )}
    >
      <Icon className={cn("h-4 w-4 shrink-0", isToDo && "text-amber-600")} aria-hidden />
      {label ?? usualLabel}
    </span>
  )
}
