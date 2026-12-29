import { useState } from "react"
import type { PensionExample } from "@/lib/fiscal/belgium/report-types"
import { startingPension } from "@/lib/pension-rule"
import { useWizard, wizardStore } from "@/lib/wizard-store"

/**
 * The amount the person chose for pension savings, the same on every page.
 * With the id of a saved simulation, the choice is only kept when that simulation is the open one.
 */
export function usePensionAmount(example: PensionExample, simulationId?: string) {
  const { state } = useWizard()
  const [here, setHere] = useState<number | null>(null)
  const isOpenOne = simulationId === undefined || state.editingSimulationId === simulationId
  const setAmount = (amount: number) => {
    if (isOpenOne) wizardStore.choosePension(example.payBefore, amount)
    else setHere(amount)
  }
  return [startingPension(example, isOpenOne ? state.pensionChoice : null, here), setAmount] as const
}
