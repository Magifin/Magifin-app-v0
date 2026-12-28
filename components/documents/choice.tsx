import type { ReactNode } from "react"
import { CheckCircle2, Circle } from "lucide-react"
import { cn } from "@/lib/utils"

interface ChoiceProps<T extends string> {
  legend: string
  /** When the same question can be on the page twice */
  name?: string
  /** An "i" next to the question */
  info?: ReactNode
  options: { value: T; label: string }[]
  value: T | null
  onChange: (value: T) => void
}

/** One question with a few answers next to each other */
export function Choice<T extends string>({ legend, name = legend, info, options, value, onChange }: ChoiceProps<T>) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-foreground">
        {info ? (
          <span className="flex items-center gap-1">
            {legend}
            {info}
          </span>
        ) : (
          legend
        )}
      </legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary",
              option.value === value
                ? "border-primary bg-primary/10 font-semibold text-primary"
                : "border-border text-muted-foreground",
            )}
          >
            {option.value === value ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
            ) : (
              <Circle className="h-4 w-4 shrink-0" aria-hidden />
            )}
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
}
