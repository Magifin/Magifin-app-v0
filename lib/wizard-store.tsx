"use client"

import {
  createContext,
  useContext,
  useCallback,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import { eraseInsuranceDraft } from "@/lib/insurance-draft"
import type { FolderTab } from "@/lib/resume-url"
import { eraseWaitingFiles } from "@/lib/waiting-files"
import { defaultAnswers, getAvailableSteps, withDefaultAnswers, type WizardAnswers } from "@/lib/wizard/answers"
import { replaceStatementFile } from "@/lib/wizard/gains"
import { keepForYear } from "@/lib/wizard/year-change"

export * from "@/lib/wizard/answers"

export interface WizardState {
  answers: WizardAnswers
  currentStepId: string
  completedStepIds: string[]
  editingSimulationId: string | null
  lastSavedAnswers: WizardAnswers | null  // Track saved state to detect unsaved changes
  /** When the version these changes start from was saved. Another tab may have saved a newer one. */
  savedAt: string | null
  /** Account that filled in this draft. Null for a visitor. */
  ownerId: string | null
  /** The result of exactly these answers was shown */
  resultSeen: boolean
  /** The result was opened once, also with other answers: it is the page to go back to */
  resultOpened: boolean
  /** The tab of the folder to go back to after a change. Null: the results. */
  returnTab: FolderTab | null
  /** Pension savings chosen for a year, for each person. Every page starts from it. */
  pensionChoice: { year: number; amount: number } | null
}

const defaultState: WizardState = {
  answers: defaultAnswers,
  currentStepId: "taxYear",
  completedStepIds: [],
  editingSimulationId: null,
  lastSavedAnswers: null,
  savedAt: null,
  ownerId: null,
  resultSeen: false,
  resultOpened: false,
  returnTab: null,
  pensionChoice: null,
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

const keptIds = ({ keptDocuments }: WizardAnswers) => Object.values(keptDocuments).flat()

/** Another tab of the browser, or another app, is on screen */
export const isHiddenTab = () => globalThis.document?.visibilityState === "hidden"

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
      savedAt: draft.savedAt ?? null,
      ownerId: ownerOf(draft),
      resultSeen: draft.resultSeen ?? false,
      resultOpened: draft.resultOpened ?? draft.resultSeen ?? false,
      returnTab: draft.returnTab ?? null,
      pensionChoice: draft.pensionChoice ?? null,
    }
    emit()
  }

  /**
   * Called when the session is known or changes. The draft of a visitor goes to the account they
   * open. The draft of an account is erased as soon as someone else, or nobody, is signed in.
   *
   * Every open tab hears the news, but only the tab on screen may write: a forgotten one would put its
   * old answers over the newer ones. It lets go of its draft, and reads the shared one when it is shown.
   */
  const setUser = (userId: string | null) => {
    if (typeof window === "undefined" || userId === currentUser) return
    const isFirstTime = currentUser === undefined
    currentUser = userId
    if (!isFirstTime && isHiddenTab()) {
      state = { ...defaultState, ownerId: userId }
      isHydrated = false
      emit()
      return
    }
    hydrate()
    const belongsToOther = state.ownerId !== null && state.ownerId !== userId
    void eraseWaitingFiles(belongsToOther ? keptIds(state.answers) : [])
    if (belongsToOther) state = { ...defaultState, ownerId: userId }
    else if (state.ownerId !== userId) state = { ...state, ownerId: userId }
    else if (userId !== null) return
    if (userId === null || belongsToOther) {
      localStorage.removeItem(LAST_VIEWED_KEY)
      eraseInsuranceDraft()
    }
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

  /** Several answers at once, for example from a document that was read and checked */
  const changeAnswers = (change: (answers: WizardAnswers) => WizardAnswers) => {
    state = { ...state, answers: change(state.answers), resultSeen: false }
    persist()
    emit()
  }

  /**
   * Another declaration year. With `keep`, the answers stay and the person checks them again. Without, only the
   * municipality stays. A saved simulation keeps its own year, so this becomes a new one.
   */
  const changeYear = (taxYear: number, keep: boolean) => {
    const { answers, completedStepIds, editingSimulationId, ownerId } = state
    const { region, municipality } = answers
    const next = keep ? keepForYear(answers, completedStepIds, taxYear) : withDefaultAnswers({ taxYear, region, municipality })
    if (editingSimulationId) next.keptDocuments = {}
    const isBack = keep && !next.earlierAnswers
    state = {
      ...defaultState,
      answers: next,
      currentStepId: "taxYear",
      completedStepIds: isBack ? (answers.earlierAnswers?.stepIds ?? completedStepIds) : [],
      ownerId,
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

  /** Starts a new simulation from answers that were already checked, at the first open question */
  const startFrom = (answers: WizardAnswers, stepId: string) => {
    isHydrated = true
    state = {
      ...defaultState,
      answers,
      currentStepId: stepId,
      completedStepIds: answers.importedSteps,
      ownerId: currentUser ?? null,
    }
    persist()
    emit()
  }

  /** Adds checked answers of a tax return to the open simulation. Without a step, no question is left. */
  const updateFrom = (answers: WizardAnswers, stepId?: string) => {
    state = {
      ...state,
      answers,
      currentStepId: stepId ?? state.currentStepId,
      completedStepIds: answers.importedSteps,
      resultSeen: false,
    }
    persist()
    emit()
  }

  /** Opens a saved simulation in the wizard, at one question */
  const editSimulation = (
    saved: { id: string; savedAt: string; answers: Partial<WizardAnswers> },
    stepId = "taxYear",
    returnTab: FolderTab | null = null,
  ) => {
    const answers = withDefaultAnswers(saved.answers)
    isHydrated = true
    state = {
      answers,
      currentStepId: stepId,
      completedStepIds: getAvailableSteps(answers).map((step) => step.id),
      editingSimulationId: saved.id,
      lastSavedAnswers: answers,
      savedAt: saved.savedAt,
      ownerId: currentUser ?? state.ownerId,
      resultSeen: false,
      resultOpened: true,
      returnTab,
      pensionChoice: state.editingSimulationId === saved.id ? state.pensionChoice : null,
    }
    persist()
    emit()
  }

  /** The open simulation was changed on its own page. Changes that are not saved yet stay as they are. */
  const followSaved = (saved: { id: string; savedAt: string; answers: Partial<WizardAnswers> }) => {
    hydrate()
    if (state.editingSimulationId !== saved.id || hasUnsavedChanges()) return
    editSimulation(saved, state.currentStepId, state.returnTab)
  }

  /** The next save creates a new simulation instead of changing the one that was opened */
  const detachFromSaved = () => {
    state = { ...state, editingSimulationId: null, lastSavedAnswers: null, savedAt: null }
    persist()
    emit()
  }

  /** A document got its place in the account, so the answers point to it there */
  const replaceDocument = (waitingId: string, documentId: string) => {
    const keptDocuments = Object.fromEntries(
      Object.entries(state.answers.keptDocuments).map(([paper, ids]) => [
        paper,
        [...new Set(ids.map((id) => (id === waitingId ? documentId : id)))],
      ]),
    )
    const gainDetails = replaceStatementFile(state.answers.gainDetails, waitingId, documentId)
    state = { ...state, answers: { ...state.answers, keptDocuments, gainDetails } }
    persist()
    emit()
  }

  const choosePension = (year: number, amount: number) => {
    hydrate()
    state = { ...state, pensionChoice: { year, amount } }
    persist()
    emit()
  }

  const markResultSeen = () => {
    if (state.resultSeen && state.resultOpened) return
    state = { ...state, resultSeen: true, resultOpened: true }
    persist()
    emit()
  }

  /**
   * Links the draft to the simulation it was saved as. Does nothing if another draft was opened
   * while the save was running.
   */
  const linkToSaved = (sent: WizardState, saved: { id: string; savedAt: string }) => {
    const isSameDraft =
      state.ownerId === sent.ownerId &&
      state.editingSimulationId === sent.editingSimulationId &&
      state.answers !== defaultAnswers
    if (!isSameDraft) return
    state = {
      ...state,
      editingSimulationId: saved.id,
      lastSavedAnswers: sent.answers,
      savedAt: saved.savedAt,
    }
    localStorage.setItem(LAST_VIEWED_KEY, saved.id)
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

  /** Opening this simulation, or a new one without an id, would replace answers that are not saved yet */
  const wouldLoseDraft = (simulationId: string | null): boolean => {
    hydrate()
    return hasUnsavedChanges() && (simulationId === null || state.editingSimulationId !== simulationId)
  }

  /** Goes on with changes to a saved simulation that are not saved yet. False if there are none. */
  const resumeChanges = (simulationId: string, stepId?: string, returnTab: FolderTab | null = null): boolean => {
    hydrate()
    if (state.editingSimulationId !== simulationId || !hasUnsavedChanges()) return false
    state = { ...state, currentStepId: stepId ?? state.currentStepId, returnTab }
    persist()
    emit()
    return true
  }

  return {
    getSnapshot,
    getServerSnapshot,
    subscribe,
    hydrate,
    setUser,
    startFrom,
    updateFrom,
    editSimulation,
    followSaved,
    setAnswer,
    changeAnswers,
    changeYear,
    goToStep,
    markStepComplete,
    setCompletedStepIds,
    resetWizard,
    detachFromSaved,
    linkToSaved,
    replaceDocument,
    choosePension,
    markResultSeen,
    hasUnsavedChanges,
    wouldLoseDraft,
    resumeChanges,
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

  const hasUnsavedChanges = useCallback(() => {
    return store.hasUnsavedChanges()
  }, [])

  return (
    <WizardContext.Provider
      value={{ state, setAnswer, goToStep, markStepComplete, setCompletedStepIds, resetWizard, hasUnsavedChanges }}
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
