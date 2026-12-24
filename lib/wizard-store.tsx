"use client"

import {
  createContext,
  useContext,
  useCallback,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import type { PersonDetails } from "@/lib/wizard/person-fields"

// === Types ===
export type Region = "Wallonie" | "Bruxelles" | "Flandre" | null
export type Status = "Salarie" | "Independant" | "Retraite" | "Etudiant" | null
export type HouseholdSituation =
  | "Isole"
  | "Couple"
  | "CoupleDeuxRevenus"
  | "Cohabitant"
  | null
export type IncomeBracket =
  | "0-20000"
  | "20000-35000"
  | "35000-50000"
  | "50000-80000"
  | "80000+"
  | null

// New fields for exact income input
export type AnnualGrossIncome = number
export type TaxesAlreadyPaid = number
export type HousingStatus =
  | "Locataire"
  | "ProprietaireAvecPret"
  | "ProprietaireSansPret"
  | null
export type PropertyUse = "HabitationPropreUnique" | "Autre" | null
export type YesNo = "Oui" | "Non" | null

export type MortgageBorrowers = "both" | "you" | "partner" | null

export interface WizardAnswers {
  taxYear: number | null
  region: Region
  /** INS code of the municipality, for example "92094" */
  municipality: string | null
  status: Status
  householdSituation: HouseholdSituation
  incomeBracket: IncomeBracket
  annualGrossIncome: AnnualGrossIncome
  taxesAlreadyPaid: TaxesAlreadyPaid
  children: number
  childcare: YesNo
  childcareCost: number
  serviceVouchers: YesNo
  serviceVouchersAmount: number
  pensionSaving: YesNo
  pensionSavingAmount: number
  housingStatus: HousingStatus
  propertyUse: PropertyUse
  mortgageInterest: number | null
  mortgageCapital: number | null
  hasMortgagePayments: YesNo
  mortgageInsuranceYesNo: YesNo
  mortgageInsuranceCategory: MortgageInsuranceCategory
  mortgageInsuranceAnnualPremium: number | null
  mortgageInsuranceLinkedToLoan: boolean | null
  /** Amounts of each person. Salary, tax withheld, pension savings and vouchers of the first person have their own keys above. */
  you: PersonDetails
  partner: PersonDetails
  bothAged66: boolean
  /** Code 1003: married or registered as legal cohabitants during the income year */
  marriedThisYear: boolean
  childrenDisabled: number
  childrenUnderThree: number
  /** Children in equal shared custody, not included in `children` */
  sharedChildren: number
  sharedChildrenDisabled: number
  sharedChildrenUnderThree: number
  dependants66: number
  otherDependants: number
  childcareDays: number
  hasOtherProperty: YesNo
  mortgageYear: number | null
  mortgageBorrowers: MortgageBorrowers
  donations: number
}

/** Married or legal cohabitants file one declaration together */
/** Married or legal cohabitants */
export function hasLegalPartner(answers: WizardAnswers): boolean {
  return answers.householdSituation === "Couple" || answers.householdSituation === "CoupleDeuxRevenus"
}

/** Two people on one declaration. In the year of the marriage each partner files alone. */
export function isCouple(answers: WizardAnswers): boolean {
  return hasLegalPartner(answers) && !answers.marriedThisYear
}

export function bothHaveSalary(answers: WizardAnswers): boolean {
  return isCouple(answers) && answers.householdSituation === "CoupleDeuxRevenus"
}

export function hasChildren(answers: WizardAnswers): boolean {
  return answers.children + answers.sharedChildren > 0
}

export type MortgageInsuranceCategory = "solde_restant_du" | "other" | null

export type WizardMode = "new" | "draft" | "edit" | "duplicate"

export interface WizardState {
  answers: WizardAnswers
  currentStepId: string
  completedStepIds: string[]
  editingSimulationId: string | null
  lastSavedAnswers: WizardAnswers | null  // Track saved state to detect unsaved changes
  wizardMode: WizardMode | null
}

// === Step definitions ===
export interface WizardStep {
  id: string
  title: string
  shortTitle: string
  condition?: (answers: WizardAnswers) => boolean
}

export const WIZARD_STEPS: WizardStep[] = [
  { id: "taxYear", title: "Déclaration fiscale", shortTitle: "Déclaration" },
  { id: "region", title: "Votre région", shortTitle: "Région" },
  {
    id: "municipality",
    title: "Votre commune",
    shortTitle: "Commune",
    condition: (a) => a.region === "Wallonie",
  },
  { id: "status", title: "Statut professionnel", shortTitle: "Statut" },
  { id: "situation", title: "Situation du ménage", shortTitle: "Ménage" },
  { id: "revenu", title: "Salaire et impôts retenus", shortTitle: "Salaire" },
  { id: "otherIncome", title: "Autres revenus", shortTitle: "Autres revenus" },
  { id: "children", title: "Personnes à charge", shortTitle: "À charge" },
  {
    id: "childcare",
    title: "Frais de garde",
    shortTitle: "Garde",
    condition: hasChildren,
  },
  { id: "services", title: "Titres-services", shortTitle: "Titres-services" },
  { id: "pension", title: "Épargne pension", shortTitle: "Pension" },
  { id: "housing", title: "Logement", shortTitle: "Logement" },
  {
    id: "propertyUse",
    title: "Usage du bien",
    shortTitle: "Usage bien",
    condition: (a) => a.housingStatus === "ProprietaireAvecPret",
  },
  {
    id: "mortgage",
    title: "Crédit hypothécaire",
    shortTitle: "Crédit",
    condition: (a) => a.housingStatus === "ProprietaireAvecPret",
  },
  {
    id: "mortgageInsurance",
    title: "Assurance liée au prêt",
    shortTitle: "Assurance prêt",
    condition: (a) => a.housingStatus === "ProprietaireAvecPret",
  },
  { id: "otherProperty", title: "Autres biens immobiliers", shortTitle: "Autres biens" },
  { id: "expenses", title: "Autres dépenses", shortTitle: "Dépenses" },
]

// === Default state ===
const defaultAnswers: WizardAnswers = {
  taxYear: null,
  region: null,
  municipality: null,
  status: null,
  householdSituation: null,
  incomeBracket: null,
  annualGrossIncome: 0,
  taxesAlreadyPaid: 0,
  children: 0,
  childcare: null,
  childcareCost: 0,
  serviceVouchers: null,
  serviceVouchersAmount: 0,
  pensionSaving: null,
  pensionSavingAmount: 0,
  housingStatus: null,
  propertyUse: null,
  mortgageInterest: null,
  mortgageCapital: null,
  hasMortgagePayments: null,
  mortgageInsuranceYesNo: null,
  mortgageInsuranceCategory: null,
  mortgageInsuranceAnnualPremium: null,
  mortgageInsuranceLinkedToLoan: null,
  you: {},
  partner: {},
  bothAged66: false,
  marriedThisYear: false,
  childrenDisabled: 0,
  childrenUnderThree: 0,
  sharedChildren: 0,
  sharedChildrenDisabled: 0,
  sharedChildrenUnderThree: 0,
  dependants66: 0,
  otherDependants: 0,
  childcareDays: 0,
  hasOtherProperty: null,
  mortgageYear: null,
  mortgageBorrowers: null,
  donations: 0,
}

/** Simulations saved before a question existed do not have its answer */
export function withDefaultAnswers(answers: Partial<WizardAnswers>): WizardAnswers {
  return { ...defaultAnswers, ...answers }
}

const defaultState: WizardState = {
  answers: defaultAnswers,
  currentStepId: "taxYear",
  completedStepIds: [],
  editingSimulationId: null,
  lastSavedAnswers: null,
  wizardMode: null,
}

const STORAGE_KEY = "magifin_wizard_v1"

// === Store implementation ===
type Listener = () => void

function createWizardStore() {
  let state: WizardState = defaultState
  let isHydrated = false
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
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored) as WizardState
        state = {
          answers: withDefaultAnswers(parsed.answers),
          currentStepId: parsed.currentStepId || "taxYear",
          completedStepIds: parsed.completedStepIds || [],
          editingSimulationId: parsed.editingSimulationId ?? null,
          lastSavedAnswers: parsed.lastSavedAnswers || null,
          wizardMode: null,
        }
        emit()
      }
    } catch {
      // ignore parse errors
    }
  }

  const setAnswer = <K extends keyof WizardAnswers>(
    key: K,
    value: WizardAnswers[K]
  ) => {
    state = {
      ...state,
      answers: { ...state.answers, [key]: value },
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
    state = defaultState
    isHydrated = false // Reset hydration flag when explicitly resetting
    persist()
    emit()
  }

  const resetHydrationFlag = () => {
    isHydrated = false
  }

  const loadAnswers = (answers: Partial<WizardAnswers>) => {
    // Start from empty answers: a missing answer must never come from another simulation
    const mergedAnswers = withDefaultAnswers(answers)
    
    // When loading a saved simulation for editing, mark all available steps as completed for visual display
    // This shows the stepper as fully green/completed since the user is editing an existing simulation
    // Get all available steps based on the loaded answers, then mark them all as completed
    const completedStepIds =
      (state.wizardMode === "edit" || state.editingSimulationId)
        ? getAvailableSteps(mergedAnswers).map(s => s.id)  // Edit mode: mark all steps completed for visual display
        : []  // New/resume mode: start with empty, user will complete steps as they go
    
    state = {
      answers: mergedAnswers,
      currentStepId: "taxYear",
      completedStepIds: completedStepIds,
      editingSimulationId: state.editingSimulationId,
      lastSavedAnswers: state.lastSavedAnswers,
      wizardMode: state.wizardMode,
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

  const setWizardMode = (mode: WizardMode) => {
    state = { ...state, wizardMode: mode }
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
    resetHydrationFlag,
    setAnswer,
    goToStep,
    markStepComplete,
    setCompletedStepIds,
    resetWizard,
    loadAnswers,
    setEditingSimulationId,
    setWizardMode,
    markAsSaved,
    hasUnsavedChanges,
    isHydrated: () => isHydrated,
  }
}

const store = createWizardStore()

// === Resolver function ===
export function resolveWizardMode({
  searchParams,
  simulationId,
  hasDraft,
}: {
  searchParams: { get: (key: string) => string | null }
  simulationId: string | null
  hasDraft: boolean
}): WizardMode {
  if (simulationId) return "edit"
  if (searchParams.get("new") === "true") return "new"
  if (searchParams.get("resume") || hasDraft) return "draft"
  return "new"
}

// === Helper functions ===
export function getAvailableSteps(answers: WizardAnswers): WizardStep[] {
  return WIZARD_STEPS.filter((step) => !step.condition || step.condition(answers))
}

export function getStepIndex(stepId: string, answers: WizardAnswers): number {
  const available = getAvailableSteps(answers)
  return available.findIndex((s) => s.id === stepId)
}

export function getNextStepId(
  currentStepId: string,
  answers: WizardAnswers
): string | null {
  const available = getAvailableSteps(answers)
  const currentIndex = available.findIndex((s) => s.id === currentStepId)
  if (currentIndex === -1 || currentIndex >= available.length - 1) return null
  return available[currentIndex + 1].id
}

export function getPreviousStepId(
  currentStepId: string,
  answers: WizardAnswers
): string | null {
  const available = getAvailableSteps(answers)
  const currentIndex = available.findIndex((s) => s.id === currentStepId)
  if (currentIndex <= 0) return null
  return available[currentIndex - 1].id
}

export function isStepAccessible(
  stepId: string,
  currentStepId: string,
  completedStepIds: string[],
  answers: WizardAnswers
): boolean {
  if (stepId === currentStepId) return true
  if (completedStepIds.includes(stepId)) return true
  return false
}

export function getLastCompletedStepId(
  completedStepIds: string[],
  answers: WizardAnswers
): string | null {
  const available = getAvailableSteps(answers)
  for (let i = available.length - 1; i >= 0; i--) {
    if (completedStepIds.includes(available[i].id)) {
      return available[i].id
    }
  }
  return null
}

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
  loadAnswers: (answers: Partial<WizardAnswers>) => void
  setEditingSimulationId: (simulationId: string | null) => void
  setWizardMode: (mode: WizardMode) => void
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

  const loadAnswers = useCallback((answers: Partial<WizardAnswers>) => {
    store.loadAnswers(answers)
  }, [])

  const setEditingSimulationId = useCallback((simulationId: string | null) => {
    store.setEditingSimulationId(simulationId)
  }, [])

  const setWizardMode = useCallback((mode: WizardMode) => {
    store.setWizardMode(mode)
  }, [])

  const markAsSaved = useCallback(() => {
    store.markAsSaved()
  }, [])

  const hasUnsavedChanges = useCallback(() => {
    return store.hasUnsavedChanges()
  }, [])

  const resetHydrationFlag = useCallback(() => {
    store.resetHydrationFlag()
  }, [])

  return (
    <WizardContext.Provider
      value={{ state, setAnswer, goToStep, markStepComplete, setCompletedStepIds, resetWizard, loadAnswers, setEditingSimulationId, setWizardMode, markAsSaved, hasUnsavedChanges }}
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
