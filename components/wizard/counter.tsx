"use client"

import { Minus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { InfoTip } from "@/components/wizard/info-tip"
import type { Explanation } from "@/lib/wizard/explanations"

interface CounterProps {
  label: string
  help?: string
  info?: Explanation
  value: number
  max?: number
  onChange: (value: number) => void
}

export function Counter({ label, help, info, value, max = 10, onChange }: CounterProps) {
  return (
    <div className="flex items-center justify-between gap-4 p-4">
      <div>
        <div className="flex items-center gap-1">
          <p className="text-sm font-medium text-foreground">{label}</p>
          {info && <InfoTip {...info} />}
        </div>
        {help && <p className="text-xs text-muted-foreground">{help}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => onChange(value - 1)}
          disabled={value <= 0}
          aria-label={`Retirer : ${label}`}
        >
          <Minus className="h-4 w-4" />
        </Button>
        <span className="w-8 text-center font-[family-name:var(--font-heading)] text-xl font-bold text-foreground">
          {value}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => onChange(value + 1)}
          disabled={value >= max}
          aria-label={`Ajouter : ${label}`}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
