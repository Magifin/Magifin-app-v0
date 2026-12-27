import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface PillsProps<T extends string | number> {
  legend: ReactNode
  /** Groups the radio buttons */
  name: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  className?: string
}

/** A choice between a few short answers, side by side */
export const Pills = <T extends string | number>({ legend, name, options, value, onChange, className }: PillsProps<T>) => (
  <fieldset>
    <legend className="text-sm font-semibold text-card-foreground">{legend}</legend>
    <div className={cn("mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4", className)}>
      {options.map((option) => (
        <label
          key={option.value}
          className={cn(
            "cursor-pointer rounded-lg border px-3 py-2.5 text-center text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary",
            option.value === value
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border text-foreground hover:border-primary/40",
          )}
        >
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </div>
  </fieldset>
)
