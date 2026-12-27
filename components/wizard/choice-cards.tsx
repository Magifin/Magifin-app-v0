"use client"

import { Check, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export interface Choice<T> {
  value: T
  label: string
  description?: string
  icon: LucideIcon
}

interface ChoicesProps<T, C> {
  options: C[]
  value: T | null
  onChange: (value: T) => void
}

/** One answer out of a few, as large cards */
export function ChoiceCards<T extends string>({ options, value, onChange }: ChoicesProps<T, Choice<T>>) {
  return (
    <div className="mt-6 grid gap-3 sm:grid-cols-2">
      {options.map(({ value: option, label, description, icon: Icon }) => {
        const isSelected = value === option
        return (
          <button
            key={option}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(option)}
            className={cn(
              "flex items-center gap-4 rounded-2xl border-2 bg-card p-4 text-left transition-colors",
              isSelected ? "border-primary" : "border-border hover:border-primary/40",
            )}
          >
            <span
              className={cn(
                "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-colors",
                isSelected ? "bg-primary text-primary-foreground" : "bg-accent/15 text-primary",
              )}
            >
              <Icon className="h-6 w-6" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-foreground">{label}</span>
              {description && <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>}
            </span>
            <span
              aria-hidden
              className={cn(
                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                isSelected ? "border-primary bg-primary text-primary-foreground" : "border-border",
              )}
            >
              {isSelected && <Check className="h-3 w-3" strokeWidth={3} />}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** One answer out of a few short ones, side by side */
export function ChoicePills<T extends string | number>({
  options,
  value,
  onChange,
}: ChoicesProps<T, { value: T; label: string; description?: string }>) {
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {options.map(({ value: option, label, description }) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className={cn(
            "min-h-12 min-w-24 flex-1 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors",
            value === option
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground hover:border-primary/40",
          )}
        >
          {label}
          {description && <span className="block text-xs font-normal opacity-80">{description}</span>}
        </button>
      ))}
    </div>
  )
}
