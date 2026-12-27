"use client"

import { useEffect, useState } from "react"
import { requestJson } from "@/lib/request-json"

/** The declarations the signed-in user has unlocked. Null until they are known. */
export function useUnlockedYears(): number[] | null {
  const [years, setYears] = useState<number[] | null>(null)
  useEffect(() => {
    let active = true
    requestJson<{ unlockedYears: number[] }>("/api/access")
      .then(({ unlockedYears }) => active && setYears(unlockedYears))
      .catch(() => {}) // Nothing is shown about limits; they are still checked when something is added
    return () => {
      active = false
    }
  }, [])
  return years
}
