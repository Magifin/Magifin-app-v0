"use client"

import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { MIN_AGE } from "@/lib/insurance-request"

const MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
]
const OLDEST = 100

const pad = (value: number) => String(value).padStart(2, "0")
const DAYS = Array.from({ length: 31 }, (_, i) => ({ value: pad(i + 1), label: String(i + 1) }))
const MONTH_OPTIONS = MONTHS.map((label, i) => ({ value: pad(i + 1), label }))

interface BirthDateProps {
  /** YYYY-MM-DD, or empty */
  value: string
  /** Empty until the three parts are chosen */
  onChange: (value: string) => void
}

/** Day, month and year to choose from three lists. The years end where someone is old enough. */
export function BirthDate({ value, onChange }: BirthDateProps) {
  const [[year, month, day], setParts] = useState(() => (value ? value.split("-") : ["", "", ""]))
  const change = (next: [string, string, string]) => {
    setParts(next)
    onChange(next.every(Boolean) ? next.join("-") : "")
  }
  const lastYear = new Date().getFullYear() - MIN_AGE
  const years = Array.from({ length: OLDEST - MIN_AGE + 1 }, (_, i) => {
    const label = String(lastYear - i)
    return { value: label, label }
  })
  const lists = [
    { id: "bday-day", label: "Jour", options: DAYS, value: day, set: (v: string) => change([year, month, v]) },
    { id: "bday-month", label: "Mois", options: MONTH_OPTIONS, value: month, set: (v: string) => change([year, v, day]) },
    { id: "bday-year", label: "Année", options: years, value: year, set: (v: string) => change([v, month, day]) },
  ]

  return (
    <fieldset className="grid max-w-md grid-cols-[4fr_6fr_5fr] gap-3">
      <legend className="sr-only">Date de naissance</legend>
      {lists.map(({ id, label, options, value: chosen, set }) => (
        <div key={id}>
          <label htmlFor={id} className="text-sm font-medium text-foreground">
            {label}
          </label>
          <div className="relative mt-2">
            <select
              id={id}
              autoComplete={id}
              value={chosen}
              onChange={(event) => set(event.target.value)}
              className="h-12 w-full cursor-pointer appearance-none rounded-lg border border-input bg-card pr-8 pl-3 text-base text-foreground outline-none hover:border-primary/40 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <option value="" disabled>
                Choisir
              </option>
              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden
              className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            />
          </div>
        </div>
      ))}
    </fieldset>
  )
}
