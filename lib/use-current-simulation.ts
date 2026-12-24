"use client"

import { useEffect, useState } from "react"
import type { Simulation } from "@/lib/supabase/types"
import { LAST_VIEWED_KEY } from "@/lib/wizard-store"

/** The saved simulation viewed last, or else the newest one */
export function useCurrentSimulation() {
  const [state, setState] = useState({
    simulation: null as Simulation | null,
    count: 0,
    loading: true,
    failed: false,
  })

  useEffect(() => {
    let active = true
    fetch("/api/simulations/list")
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status))
        const simulations: Simulation[] = (await res.json()).simulations ?? []
        const lastViewed = localStorage.getItem(LAST_VIEWED_KEY)
        const simulation = simulations.find((s) => s.id === lastViewed) ?? simulations[0] ?? null
        if (active) setState({ simulation, count: simulations.length, loading: false, failed: false })
      })
      .catch(() => {
        if (active) setState({ simulation: null, count: 0, loading: false, failed: true })
      })
    return () => {
      active = false
    }
  }, [])

  return state
}
