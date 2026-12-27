"use client"

import { XCircle, type LucideIcon } from "lucide-react"
import { ChoiceCards } from "@/components/wizard/choice-cards"
import { useIsSection } from "@/components/wizard/step-heading"
import { cn } from "@/lib/utils"
import type { YesNo } from "@/lib/wizard-store"

interface YesNoChoiceProps {
  value: YesNo
  onChange: (value: "Oui" | "Non") => void
  icon: LucideIcon
  yes: string
  no: string
}

export function YesNoChoice({ value, onChange, icon, yes, no }: YesNoChoiceProps) {
  if (useIsSection()) return <YesNoButtons value={value} onChange={onChange} />
  return (
    <ChoiceCards
      options={[
        { value: "Oui", label: "Oui", description: yes, icon },
        { value: "Non", label: "Non", description: no, icon: XCircle },
      ]}
      value={value}
      onChange={onChange}
    />
  )
}

/** The same choice next to other questions, without explanations */
export function YesNoButtons({ value, onChange }: Pick<YesNoChoiceProps, "value" | "onChange">) {
  return (
    <div className="mt-4 flex gap-2">
      {(["Oui", "Non"] as const).map((answer) => (
        <button
          key={answer}
          type="button"
          aria-pressed={value === answer}
          onClick={() => onChange(answer)}
          className={cn(
            "min-h-11 rounded-lg border px-6 text-sm font-semibold transition-colors",
            value === answer
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground hover:border-primary/40",
          )}
        >
          {answer}
        </button>
      ))}
    </div>
  )
}
