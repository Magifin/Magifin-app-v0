"use client"

import {
  createContext,
  useContext,
  useCallback,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import { defaultAnswers, getAvailableSteps, withDefaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"

export * from "@/lib/wizard/answers"

export interface WizardState {
  answers: WizardAnswers
  currentStepId: string
  completedStepIds: string[]
  editingSimulationId: string | null
  lastSavedAnswers: WizardAnswers | null  // Track saved state to detect unsaved changes
  /** Account that filled in this draft. Null for a visitor. */
  ownerId: string | null
  /** The result of exactly these answers was shown */
  resultSeen: boolean
}

const defaultState: WizardState = {
  answers: defaultAnswers,
  currentStepId: "taxYear",
  completedStepIds: [],
  editingSimulationId: null,
  lastSavedAnswers: null,
  ownerId: null,
  resultSeen: false,
}

const STORAGE_KEY = "magifin_wizard_v1"
export const LAST_VIEWED_KEY = "magifin_last_viewed_simulation_id"

/** Drafts from before `ownerId` existed: one that was already saved belongs to an unknown account */
function ownerOf(draft: Partial<WizardState>): string | null {
  return draft.ownerId ?? (draft.ownerId === undefined && draft.editingSimulationId ? "unknown" : null)
}

function readDraft(): WizardState | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null")
  } catch {
    return null
  }
}

// === Store implementation ===
type Listener = () => void

function createWizardStore() {
  let state: WizardState = defaultState
  let isHydrated = false
  /** Undefined until the session is known */
  let currentUser: string | null | undefined
  const listeners = new Set<Listener>()

  const getSnapshot = () => state
  const getServerSnapshot = () => defaultState

  const subscribe = (listener: Listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  const emit = () => {
    listeners.forEach((l) => l())
  }

  const persist = () => {
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      } catch {
        // ignore storage errors
      }
    }
  }

  const hydrate = () => {
    if (isHydrated || typeof window === "undefined") return
    isHydrated = true
    const draft = readDraft()
    if (!draft) return
    state = {
      answers: withDefaultAnswers(draft.answers),
      currentStepId: draft.currentStepId || "taxYear",
      completedStepIds: draft.completedStepIds || [],
      editingSimulationId: draft.editingSimulationId ?? null,
      lastSavedAnswers: draft.lastSavedAnswers ? withDefaultAnswers(draft.lastSavedAnswers) : null,
      ownerId: ownerOf(draft),
      resultSeen: draft.resultSeen ?? false,
    }
    emit()
  }

  /**
   * Called when the session is known or changes. The draft of a visitor goes to the account they
   * open. The draft of an account is erased as soon as someone else, or nobody, is signed in.
   */
  const setUser = (userId: string | null) => {
    if (typeof window === "undefined" || userId === currentUser) return
    currentUser = userId
    hydrate()
    const belongsToOther = state.ownerId !== null && state.ownerId !== userId
    if (belongsToOther) state = { ...defaultState, ownerId: userId }
    else if (state.ownerId !== userId) state = { ...state, ownerId: userId }
    else if (userId !== null) return
    if (userId === null || belongsToOther) localStorage.removeItem(LAST_VIEWED_KEY)
    // Name and email written by an earlier version of the app
    localStorage.removeItem("magifin_user_v1")
    persist()
    emit()
  }

  const setAnswer = <K extends keyof WizardAnswers>(
    key: K,
    value: WizardAnswers[K]
  ) => {
    state = {
      ...state,
      answers: { ...state.answers, [key]: value },
      resultSeen: false,
    }
    persist()
    emit()
  }

  const goToStep = (stepId: string) => {
    state = { ...state, currentStepId: stepId }
    persist()
    emit()
  }

  const markStepComplete = (stepId: string) => {
    if (!state.completedStepIds.includes(stepId)) {
      state = {
        ...state,
        completedStepIds: [...state.completedStepIds, stepId],
      }
      persist()
      emit()
    }
  }

  const setCompletedStepIds = (stepIds: string[]) => {
    state = {
      ...state,
      completedStepIds: stepIds,
    }
    persist()
    emit()
  }

  const resetWizard = () => {
    state = { ...defaultState, ownerId: currentUser ?? null }
    isHydrated = false // Reset hydration flag when explicitly resetting
    persist()
    emit()
  }

  /** Opens a saved simulation in the wizard, at one question */
  const editSimulation = (simulationId: string, saved: Partial<WizardAnswers>, stepId = "taxYear") => {
    const answers = withDefaultAnswers(saved)
    isHydrated = true
    state = {
      answers,
      currentStepId: stepId,
      completedStepIds: getAvailableSteps(answers).map((step) => step.id),
      editingSimulationId: simulationId,
      lastSavedAnswers: answers,
      ownerId: currentUser ?? state.ownerId,
      resultSeen: false,
    }
    persist()
    emit()
  }

  const setEditingSimulationId = (simulationId: string | null) => {
    state = {
      ...state,
      editingSimulationId: simulationId,
    }
    persist()
    emit()
  }

  const markResultSeen = () => {
    if (state.resultSeen) return
    state = { ...state, resultSeen: true }
    persist()
    emit()
  }

  const markAsSaved = () => {
    // Snapshot current answers as the "saved" baseline
    state = {
      ...state,
      lastSavedAnswers: { ...state.answers },
    }
    persist()
    emit()
  }

  /**
   * Links the draft to the simulation it was saved as. Does nothing if another draft was opened
   * while the save was running.
   */
  const linkToSaved = (sent: WizardState, simulationId: string) => {
    const isSameDraft =
      state.ownerId === sent.ownerId &&
      state.editingSimulationId === sent.editingSimulationId &&
      state.answers !== defaultAnswers
    if (!isSameDraft) return
    state = { ...state, editingSimulationId: simulationId, lastSavedAnswers: sent.answers }
    localStorage.setItem(LAST_VIEWED_KEY, simulationId)
    persist()
    emit()
  }

  const hasUnsavedChanges = (): boolean => {
    // If lastSavedAnswers is null, this is a fresh unsaved draft
    if (state.lastSavedAnswers === null) {
      // Check if user has entered any meaningful data
      return JSON.stringify(state.answers) !== JSON.stringify(defaultAnswers)
    }

    // If lastSavedAnswers exists, compare current to saved
    return JSON.stringify(state.answers) !== JSON.stringify(state.lastSavedAnswers)
  }

  return {
    getSnapshot,
    getServerSnapshot,
    subscribe,
    hydrate,
    setUser,
    editSimulation,
    setAnswer,
    goToStep,
    markStepComplete,
    setCompletedStepIds,
    resetWizard,
    setEditingSimulationId,
    markAsSaved,
    linkToSaved,
    markResultSeen,
    hasUnsavedChanges,
    isHydrated: () => isHydrated,
  }
}

const store = createWizardStore()

// === React Context ===
interface WizardContextValue {
  state: WizardState
  setAnswer: <K extends keyof WizardAnswers>(
    key: K,
    value: WizardAnswers[K]
  ) => void
  goToStep: (stepId: string) => void
  markStepComplete: (stepId: string) => void
  setCompletedStepIds: (stepIds: string[]) => void
  resetWizard: () => void
  setEditingSimulationId: (simulationId: string | null) => void
  markAsSaved: () => void
  hasUnsavedChanges: () => boolean
}

const WizardContext = createContext<WizardContextValue | null>(null)

export function WizardProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot
  )

  // NOTE: hydrate() is NOT called here automatically
  // Instead, WizardContent will explicitly call hydrate() only if needed
  // This prevents old localStorage state from being loaded when user clicks "Nouvelle simulation"

  const setAnswer = useCallback(
    <K extends keyof WizardAnswers>(key: K, value: WizardAnswers[K]) => {
      store.setAnswer(key, value)
    },
    []
  )

  const goToStep = useCallback((stepId: string) => {
    store.goToStep(stepId)
  }, [])

  const markStepComplete = useCallback((stepId: string) => {
    store.markStepComplete(stepId)
  }, [])

  const setCompletedStepIds = useCallback((stepIds: string[]) => {
    store.setCompletedStepIds(stepIds)
  }, [])

  const resetWizard = useCallback(() => {
    store.resetWizard()
  }, [])

  const setEditingSimulationId = useCallback((simulationId: string | null) => {
    store.setEditingSimulationId(simulationId)
  }, [])

  const markAsSaved = useCallback(() => {
    store.markAsSaved()
  }, [])

  const hasUnsavedChanges = useCallback(() => {
    return store.hasUnsavedChanges()
  }, [])

  return (
    <WizardContext.Provider
      value={{ state, setAnswer, goToStep, markStepComplete, setCompletedStepIds, resetWizard, setEditingSimulationId, markAsSaved, hasUnsavedChanges }}
    >
      {children}
    </WizardContext.Provider>
  )
}

export function useWizard() {
  const ctx = useContext(WizardContext)
  if (!ctx) {
    throw new Error("useWizard must be used within a WizardProvider")
  }
  return ctx
}

// Direct store access for non-React contexts
export { store as wizardStore }
