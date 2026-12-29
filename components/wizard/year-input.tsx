"use client"

import { useEffect, useState } from "react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

const readYear = (text: string) => {
  const year = Number(text)
  return year >= 1970 && year <= new Date().getFullYear() ? year : null
}

interface YearInputProps {
  value: number | null
  onChange: (value: number | null) => void
  id?: string
  /** The calculation still waits for this year */
  isMissing?: boolean
  "aria-label"?: string
}

export function YearInput({ value, onChange, isMissing = false, ...props }: YearInputProps) {
  const [text, setText] = useState(value ? String(value) : "")
  useEffect(() => {
    if (value !== null && readYear(text) !== value) setText(String(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the value changes, not the text
  }, [value])
  const invalid = text.length === 4 && readYear(text) === null
  return (
    <div>
      <Input
        {...props}
        type="text"
        inputMode="numeric"
        maxLength={4}
        placeholder="Ex : 2019"
        value={text}
        aria-invalid={invalid}
        data-missing={isMissing || undefined}
        onChange={(e) => {
          setText(e.target.value)
          onChange(readYear(e.target.value))
        }}
        className={cn("w-40", isMissing && "border-amber-500 bg-card")}
      />
      {invalid && <p className="mt-1 text-xs text-destructive">Vérifiez l&apos;année.</p>}
    </div>
  )
}
