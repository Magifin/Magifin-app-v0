"use client"

import { Check, CircleAlert, ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import type { UncoveredCase } from "@/lib/coverage"
import { MYMINFIN_URL } from "@/lib/myminfin"

export interface UncoveredCasesProps {
  options: readonly { id: UncoveredCase; label: string; text: string }[]
  /** Null: not answered yet */
  value: UncoveredCase[] | null
  onChange: (value: UncoveredCase[] | null) => void
}

/** Asked before any amount, so nobody gets a wrong result without knowing it */
export function UncoveredCases({ options, value, onChange }: UncoveredCasesProps) {
  const chosen = options.filter(({ id }) => value?.includes(id))

  if (value && chosen.length === 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <p className="flex items-center gap-2 text-sm text-foreground">
          <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          Vous n&apos;êtes dans aucun cas particulier
        </p>
        <Button variant="outline" size="sm" onClick={() => onChange(null)}>
          Modifier<span className="sr-only"> les cas particuliers</span>
        </Button>
      </div>
    )
  }

  return (
    <>
      <div className="divide-y divide-border/60 rounded-xl border border-border bg-card">
        {options.map(({ id, label, text }) => (
          <label key={id} className="flex cursor-pointer items-start gap-3 p-4">
            <Checkbox
              checked={value?.includes(id) ?? false}
              onCheckedChange={(on) => {
                const next = [...chosen.map((one) => one.id).filter((one) => one !== id), ...(on === true ? [id] : [])]
                onChange(next.length ? next : null)
              }}
              className="mt-0.5"
            />
            <span>
              <span className="block text-sm font-medium text-foreground">{label}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{text}</span>
            </span>
          </label>
        ))}
      </div>
      {chosen.length === 0 ? (
        <Button className="mt-4 w-full sm:w-auto" onClick={() => onChange([])}>
          Aucun de ces cas
        </Button>
      ) : (
        <div role="status" className="mt-4 rounded-xl border border-border bg-card p-5">
          <p className="flex items-start gap-2 font-semibold text-foreground">
            <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
            Magifin ne calcule pas encore votre situation
          </p>
          <p className="mt-2 text-sm text-foreground">
            Nous n&apos;affichons aucun montant, car il pourrait être faux. Pour cette déclaration, utilisez MyMinfin ou
            demandez l&apos;aide d&apos;un comptable. Vous avez coché par erreur&nbsp;? Décochez la ligne pour continuer.
          </p>
          <Button variant="outline" className="mt-4" asChild>
            <a href={MYMINFIN_URL} target="_blank" rel="noopener noreferrer">
              Ouvrir MyMinfin
              <ExternalLink className="h-4 w-4" aria-hidden />
            </a>
          </Button>
        </div>
      )}
    </>
  )
}
