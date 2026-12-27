"use client"

import { useEffect, useState } from "react"
import { Input } from "@/components/ui/input"
import { formatAmount, parseAmount } from "@/lib/amount"
import { cn } from "@/lib/utils"

interface AmountInputProps {
  value: number | null | undefined
  /** undefined when the field is empty */
  onChange: (value: number | undefined) => void
  unit?: string
  /** To line up fields with different units */
  unitClassName?: string
  /** Whole numbers only, for days or vouchers */
  integer?: boolean
  max?: number
  /** The calculation still waits for this amount */
  isMissing?: boolean
  placeholder?: string
  id?: string
  "aria-label"?: string
}

const show = (value: number | null | undefined) => (value === null || value === undefined ? "" : formatAmount(value))

/** Keeps what is typed as it is, cents included, and shows the amount it understood when leaving the field */
export function AmountInput({
  value,
  onChange,
  unit = "€",
  unitClassName,
  integer = false,
  max,
  isMissing = false,
  ...props
}: AmountInputProps) {
  const [text, setText] = useState(() => show(value))
  const read = (typed: string) => {
    const amount = parseAmount(typed)
    if (amount === undefined) return undefined
    return Math.min(integer ? Math.floor(amount) : amount, max ?? Infinity)
  }
  const invalid = text.trim() !== "" && read(text) === undefined

  // The value can also change from outside, for example when a simulation is loaded
  useEffect(() => {
    if ((read(text) ?? 0) !== (value ?? 0)) setText(show(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the value changes, not the text
  }, [value])

  return (
    <div>
      <div className="flex items-center gap-2">
        <Input
          {...props}
          type="text"
          inputMode={integer ? "numeric" : "decimal"}
          autoComplete="off"
          value={text}
          aria-invalid={invalid}
          onChange={(e) => {
            setText(e.target.value)
            onChange(read(e.target.value))
          }}
          onBlur={() => {
            if (!invalid) setText(show(read(text)))
          }}
          data-missing={isMissing || undefined}
          className={cn("w-40", isMissing && "border-amber-500 bg-card")}
        />
        <span className={cn("text-sm text-muted-foreground", unitClassName)}>{unit}</span>
      </div>
      {invalid && (
        <p className="mt-1 text-xs text-destructive">Entrez un montant, par exemple 1 250,50.</p>
      )}
    </div>
  )
}
