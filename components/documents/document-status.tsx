import { CalendarClock, CheckCircle2, CircleAlert, CircleDashed, FileCheck2, PencilLine } from "lucide-react"
import type { DocumentState } from "@/lib/dashboard-items"
import { cn } from "@/lib/utils"

/** The tax return and the proofs hold no single amount, so they say in words how far they are. "read": the file is not here. "kept": it is, but Magifin can't read it. */
type Status = DocumentState | "absent" | "ready" | "read" | "kept"

const STATUS: Record<Status, { icon: typeof CircleAlert; label: string }> = {
  missing: { icon: CircleAlert, label: "Montant manquant" },
  typed: { icon: PencilLine, label: "Montant saisi par vous" },
  estimated: { icon: CalendarClock, label: "Estimé avec votre fiche de paie" },
  certificate: { icon: FileCheck2, label: "Fiche ajoutée" },
  return: { icon: FileCheck2, label: "Repris de votre déclaration" },
  filled: { icon: CheckCircle2, label: "Montant déjà rempli" },
  read: { icon: CircleAlert, label: "Fiche à ajouter" },
  kept: { icon: FileCheck2, label: "Document ajouté" },
  absent: { icon: CircleDashed, label: "Pas encore ajouté" },
  ready: { icon: CheckCircle2, label: "Prêt" },
}

const TONES = { todo: "text-amber-800", done: "text-primary", optional: "text-muted-foreground" }

interface StatusLineProps {
  icon: typeof CircleAlert
  /** Orange: something to do. Green: done. Grey: optional. */
  tone: keyof typeof TONES
  label: string
  className?: string
}

export const StatusLine = ({ icon: Icon, tone, label, className }: StatusLineProps) => (
  <span className={cn("inline-flex items-center gap-2 text-sm font-medium", TONES[tone], className)}>
    <Icon className={cn("h-4 w-4 shrink-0", tone === "todo" && "text-amber-600")} aria-hidden />
    {label}
  </span>
)

/** Whether the amount of a paper is known, and where it comes from */
export function DocumentStatus({ state, label, className }: { state: Status; label?: string; className?: string }) {
  const { icon, label: usualLabel } = STATUS[state]
  const tone = state === "missing" || state === "read" ? "todo" : state === "absent" || state === "estimated" ? "optional" : "done"
  return <StatusLine icon={icon} tone={tone} label={label ?? usualLabel} className={className} />
}
