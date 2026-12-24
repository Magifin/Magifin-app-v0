"use client"

import { XCircle, type LucideIcon } from "lucide-react"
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
  const options = [
    { answer: "Oui" as const, Icon: icon, description: yes },
    { answer: "Non" as const, Icon: XCircle, description: no },
  ]
  return (
    <div className="mt-8 flex flex-col gap-3 sm:flex-row">
      {options.map(({ answer, Icon, description }) => (
        <button
          key={answer}
          type="button"
          aria-pressed={value === answer}
          onClick={() => onChange(answer)}
          className={cn(
            "flex flex-1 items-center gap-4 rounded-xl border p-5 transition-all",
            value === answer
              ? "border-primary bg-primary/5 shadow-sm"
              : "border-border bg-card hover:border-primary/30",
          )}
        >
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
              value === answer
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground",
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div className="text-left">
            <p className="font-semibold text-foreground">{answer}</p>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
        </button>
      ))}
    </div>
  )
}
