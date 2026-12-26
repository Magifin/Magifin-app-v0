import { useSyncExternalStore } from "react"

interface OpenSimulation {
  /** Null for a new simulation that is not saved yet */
  id: string | null
  name: string
  taxYear: number | null
}

interface MenuPlace {
  /** The year of the list that is shown */
  listYear: number | null
  simulation: OpenSimulation | null
  /** Address of the menu item that the open page belongs to, when that is another page */
  parentPage: string | null
  /** Every year with a saved simulation, the newest first */
  years: number[]
}

const START: MenuPlace = { listYear: null, simulation: null, parentPage: null, years: [] }
let place = START
const listeners = new Set<() => void>()
/** Simulations seen on this visit, so the menu does not wait when someone changes their answers */
const known = new Map<string, OpenSimulation>()

function update(change: Partial<MenuPlace>) {
  place = { ...place, ...change }
  listeners.forEach((listener) => listener())
}

/** The page of a simulation tells the menu which one is open. The two are far apart on the page. */
export function setOpenSimulation(simulation: OpenSimulation | null) {
  if (simulation?.id) known.set(simulation.id, simulation)
  update({ simulation })
}

export const setListYear = (listYear: number | null) => update({ listYear })
export const setParentPage = (parentPage: string | null) => update({ parentPage })
export const setMenuYears = (years: number[]) => update({ years })
export const getKnownSimulation = (id: string) => known.get(id)

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useMenuPlace = () =>
  useSyncExternalStore(
    subscribe,
    () => place,
    () => START,
  )
