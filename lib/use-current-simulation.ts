"use client"

import { useEffect, useState } from "react"
import { requestJson } from "@/lib/request-json"
import type { Simulation } from "@/lib/supabase/types"
import { LAST_VIEWED_KEY } from "@/lib/wizard-store"

/** The one opened or changed last in this browser, or else the one changed last on any device */
export async function loadCurrentSimulation() {
  const { simulations, total } = await requestJson<{ simulations: Simulation[]; total: number }>(
    "/api/simulations/list?limit=1",
  )
  const latest = simulations[0] ?? null
  const lastViewed = localStorage.getItem(LAST_VIEWED_KEY)
  if (!latest || !lastViewed || lastViewed === latest.id) return { simulation: latest, count: total }
  // The one viewed last can be deleted since then
  const viewed = await requestJson<{ simulation: Simulation }>(
    `/api/simulations/${encodeURIComponent(lastViewed)}`,
  ).catch(() => null)
  return { simulation: viewed?.simulation ?? latest, count: total }
}

/** The simulation to continue with */
export function useCurrentSimulation() {
  const [state, setState] = useState({
    simulation: null as Simulation | null,
    count: 0,
    loading: true,
    failed: false,
  })

  useEffect(() => {
    let active = true
    loadCurrentSimulation()
      .then((current) => {
        if (active) setState({ ...current, loading: false, failed: false })
      })
      .catch(() => {
        if (active) setState({ simulation: null, count: 0, loading: false, failed: true })
      })
    return () => {
      active = false
    }
  }, [])

  /** Shows a newer version of the same simulation without loading the page again */
  const update = (simulation: Simulation) => setState((current) => ({ ...current, simulation }))

  return { ...state, update }
}
