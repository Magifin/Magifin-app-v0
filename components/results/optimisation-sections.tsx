"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { AlertCircle, CheckCircle2, ChevronDown, Lightbulb } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/formatMoney"
import type { TaxResult } from "@/lib/fiscal/belgium/types"
import { getIncompleteItems, getSavings } from "@/lib/optimisations"
import { getTips } from "@/lib/tips"
import { useFiscalRules } from "@/lib/wizard/use-fiscal-rules"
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

const LOCKED = "Créez votre espace pour voir combien et comment."

const row = "flex items-start gap-3 rounded-lg border border-border/50 bg-card/50 p-3"

export type OptimisationPart = "savings" | "incomplete" | "suggestions" | "tips"

const ALL_PARTS: OptimisationPart[] = ["savings", "incomplete", "suggestions", "tips"]

interface OptimisationSectionsProps {
  answers: WizardAnswers
  result: TaxResult | null
  simulationId?: string
  /** Hides the amounts and reasons for visitors without an account */
  detailed?: boolean
  /** The sections to show, when a page spreads them out */
  parts?: OptimisationPart[]
  className?: string
}

/** The advantages used, the amounts still missing and what could still be used */
export function OptimisationSections({
  answers,
  result,
  simulationId,
  detailed = true,
  parts = ALL_PARTS,
  className,
}: OptimisationSectionsProps) {
  const rules = useFiscalRules(answers.taxYear)
  const savings = parts.includes("savings") ? getSavings(result) : []
  const incomplete = parts.includes("incomplete") ? getIncompleteItems(answers) : []
  const suggestions = parts.includes("suggestions") ? (result?.suggestions ?? []) : []
  const tips = parts.includes("tips") ? getTips(answers, rules) : []
  if (savings.length + incomplete.length + suggestions.length + tips.length === 0) return null

  const total = savings.reduce((sum, item) => sum + item.amount, 0)
  const gain = suggestions.reduce((sum, item) => sum + item.additionalGain, 0)

  return (
    <div className={cn("overflow-hidden rounded-lg border border-border/50", className)}>
      {savings.length > 0 && (
        <Section title="Vos avantages déjà compris dans le calcul" total={detailed ? formatMoney(total) : undefined}>
          {savings.map((item) => (
            <div key={item.id} className={row}>
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-card-foreground">{item.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {detailed ? item.reason : LOCKED}
                </p>
              </div>
              {detailed && (
                <span className="shrink-0 text-xs font-semibold text-accent">
                  {formatMoney(item.amount)}
                </span>
              )}
            </div>
          ))}
        </Section>
      )}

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

      {suggestions.length > 0 && (
        <Section
          title="Économies supplémentaires possibles"
          subtitle="Selon votre situation, pour une prochaine année."
          total={detailed ? `+${formatMoney(gain)}/an` : undefined}
          defaultOpen={!detailed}
        >
          {suggestions.map((item) => (
            <div key={item.id} className={row}>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">{item.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {detailed
                    ? `Versez ${formatMoney(item.additionalBase)} de plus pour atteindre le plafond de ${formatMoney(item.maxAmount)} par personne.`
                    : LOCKED}
                </p>
              </div>
              {detailed && (
                <p className="shrink-0 text-sm font-bold text-emerald-600">
                  +{formatMoney(item.additionalGain)}/an
                </p>
              )}
            </div>
          ))}
        </Section>
      )}

      {tips.length > 0 && (
        <Section title="Le saviez-vous ?">
          {tips.map((tip) => (
            <div key={tip.id} className={row}>
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-card-foreground">{tip.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{detailed ? tip.detail : LOCKED}</p>
              </div>
            </div>
          ))}
        </Section>
      )}
    </div>
  )
}
