"use client"

import { Check, CircleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import type { UncoveredCase } from "@/lib/coverage"
import { cn } from "@/lib/utils"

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
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onChange([])}
          className="flex min-h-14 items-center gap-3 rounded-xl border border-border bg-card p-4 text-left text-sm font-semibold text-foreground transition-colors hover:border-primary/40 sm:col-span-2"
        >
          <span className="h-4 w-4 shrink-0 rounded-[4px] border border-input" aria-hidden />
          Aucun de ces cas
        </button>
        {options.map(({ id, label, text }) => {
          const isChosen = value?.includes(id) ?? false
          return (
            <label
              key={id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors",
                isChosen ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/40",
              )}
            >
              <Checkbox
                checked={isChosen}
                onCheckedChange={(on) => {
                  const next = [...chosen.map((one) => one.id).filter((one) => one !== id), ...(on === true ? [id] : [])]
                  onChange(next.length ? next : null)
                }}
                className="mt-0.5"
              />
              <span>
                <span className="block text-sm font-semibold text-foreground">{label}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{text}</span>
              </span>
            </label>
          )
        })}
      </div>
      {chosen.length > 0 && (
        <div role="status" className="mt-4 rounded-xl border border-border bg-card p-5">
          <p className="flex items-start gap-2 font-semibold text-foreground">
            <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
            Magifin ne calcule pas encore votre situation
          </p>
          <p className="mt-2 text-sm text-foreground">
            Nous n&apos;affichons aucun montant, car il pourrait être faux. Pour cette déclaration, utilisez MyMinfin ou
            demandez l&apos;aide d&apos;un comptable.
          </p>
        </div>
      )}
    </>
  )
}
