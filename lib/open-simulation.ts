import { useSyncExternalStore } from "react"

interface OpenSimulation {
  id: string
  name: string
}

let current: OpenSimulation | null = null
const listeners = new Set<() => void>()

/** The page of a simulation tells the menu which one is open. The two are far apart on the page. */
export function setOpenSimulation(simulation: OpenSimulation | null) {
  current = simulation
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useOpenSimulation = () =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  )
