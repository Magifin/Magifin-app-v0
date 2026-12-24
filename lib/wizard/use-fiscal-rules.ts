"use client"

import { useEffect, useState } from "react"
import { getDefaultTaxYear } from "@/lib/fiscal/tax-year"

/** Value of each rule, by id */
export type FiscalRuleValues = Record<string, number>

const cache = new Map<number, FiscalRuleValues>()

/** Limits and rates of one declaration year, to show next to a question. Null until they are loaded. */
export function useFiscalRules(taxYear: number | null): FiscalRuleValues | null {
  const year = taxYear ?? getDefaultTaxYear()
  const [, setLoadedYear] = useState<number | null>(null)

  useEffect(() => {
    if (cache.has(year)) return
    let active = true
    fetch(`/api/tax/rules?year=${year}`)
      .then((res) => res.json())
      .then((data) => {
        if (!data.ok) return
        cache.set(year, data.rules)
        if (active) setLoadedYear(year)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [year])

  return cache.get(year) ?? null
}
