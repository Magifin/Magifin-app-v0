"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { AlertCircle, CheckCircle2, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/formatMoney"
import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { getIncompleteItems, getSavings, isFromDocument } from "@/lib/optimisations"
import { buildResumeUrl } from "@/lib/resume-url"
import type { WizardAnswers } from "@/lib/wizard-store"
import { cn } from "@/lib/utils"

interface SectionProps {
  title: string
  subtitle?: string
  total?: string
  defaultOpen?: boolean
  children: ReactNode
}

function Section({ title, subtitle, total, defaultOpen = true, children }: SectionProps) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border-b border-border/50 last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-muted/50"
      >
        <span>
          <span className="font-semibold text-foreground">{title}</span>
          {subtitle && <span className="mt-1 block text-xs text-muted-foreground">{subtitle}</span>}
        </span>
        <span className="flex shrink-0 items-center gap-3">
          {total && <span className="text-sm font-semibold text-primary">{total}</span>}
          <ChevronDown
            className={cn("h-4 w-4 text-foreground/60 transition-transform", !open && "-rotate-90")}
          />
        </span>
      </button>
      {open && <div className="flex flex-col gap-2 bg-muted/10 px-4 pb-4">{children}</div>}
    </div>
  )
}

const row = "flex items-start gap-3 rounded-lg border border-border/50 bg-card/50 p-3"

export type OptimisationPart = "savings" | "incomplete"

const ALL_PARTS: OptimisationPart[] = ["savings", "incomplete"]

interface OptimisationSectionsProps {
  answers: WizardAnswers
  /** For a visitor, the server leaves the advantages out of the result */
  result: TaxResult | null
  simulationId?: string
  /** The sections to show, when a page spreads them out */
  parts?: OptimisationPart[]
  className?: string
}

/** The advantages used and the amounts still missing */
export function OptimisationSections({
  answers,
  result,
  simulationId,
  parts = ALL_PARTS,
  className,
}: OptimisationSectionsProps) {
  const savings = parts.includes("savings") ? getSavings(result) : []
  const incomplete = parts.includes("incomplete") ? getIncompleteItems(answers) : []
  if (savings.length + incomplete.length === 0) return null

  const groups = [
    { title: "Lu dans vos documents", items: savings.filter((s) => isFromDocument(s.id, answers)) },
    { title: "Ajouté par vos réponses", items: savings.filter((s) => !isFromDocument(s.id, answers)) },
  ].filter((group) => group.items.length > 0)

  return (
    <div className={cn("overflow-hidden rounded-lg border border-border/50", className)}>
      {groups.map(({ title, items }) => (
        <Section
          key={title}
          title={title}
          subtitle="Déjà compris dans votre résultat"
          total={formatMoney(items.reduce((sum, item) => sum + item.amount, 0))}
        >
          {items.map((item) => (
            <div key={item.id} className={row}>
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-card-foreground">{item.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{item.reason}</p>
              </div>
              <span className="shrink-0 text-xs font-semibold text-accent">{formatMoney(item.amount)}</span>
            </div>
          ))}
        </Section>
      ))}

      {incomplete.length > 0 && (
        <Section title="Informations manquantes">
          {incomplete.map((item) => (
            <div key={item.id} className={row}>
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/60" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-card-foreground">{item.label}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{item.reason}</p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href={buildResumeUrl(item.stepId, simulationId)}>Compléter</Link>
              </Button>
            </div>
          ))}
        </Section>
      )}
    </div>
  )
}
