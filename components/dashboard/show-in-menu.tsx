"use client"

import { useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { getKnownSimulation, setOpenSimulation, setParentPage } from "@/lib/open-simulation"
import { requestJson } from "@/lib/request-json"
import type { Simulation } from "@/lib/supabase/types"

/** Shows in the left menu which simulation this page belongs to. Null for a new one. */
export function ShowInMenu({ simulationId }: { simulationId: string | null }) {
  const { user } = useAuth()
  const isSignedIn = !!user

  useEffect(() => {
    if (!isSignedIn) return
    let isActive = true
    const known = simulationId
      ? getKnownSimulation(simulationId)
      : { id: null, name: "Nouvelle simulation", taxYear: null }
    if (known) setOpenSimulation(known)
    else {
      requestJson<{ simulation: Simulation }>(`/api/simulations/${simulationId}`)
        .then(({ simulation }) => {
          if (isActive) setOpenSimulation({ id: simulationId, name: simulation.name, taxYear: simulation.tax_year })
        })
        .catch(() => {}) // The menu works without the name
    }
    return () => {
      isActive = false
      setOpenSimulation(null)
    }
  }, [isSignedIn, simulationId])

  return null
}

/** Keeps a menu item selected on a page that was opened from it */
export function ShowParentInMenu({ href }: { href: string }) {
  useEffect(() => {
    setParentPage(href)
    return () => setParentPage(null)
  }, [href])
  return null
}
