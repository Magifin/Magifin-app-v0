import { findProblem, STEPS, type InsuranceProduct, type InsuranceRequest, type RequestStep } from "@/lib/insurance-request"

const STORAGE_KEY = "magifin_insurance_draft_v1"

/** What the person answers. The rest comes from the simulation each time the questions open. */
export type DraftAnswers = Pick<InsuranceRequest, "amount" | "rhythm" | "birthDate" | "name" | "contactBy" | "phone" | "email" | "callTime"> & {
  wish?: InsuranceRequest["wish"]
}

/** A request that was started and not sent. It stays in this browser until it is sent or erased. */
export interface InsuranceDraft {
  /** Account that gave the answers */
  ownerId: string
  product: InsuranceProduct
  year: number
  step: RequestStep
  answers: DraftAnswers
}

const listeners = new Set<() => void>()

export function subscribeToDraft(listener: () => void) {
  listeners.add(listener)
  // Another tab changed it
  window.addEventListener("storage", listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", listener)
  }
}

export function readStoredDraft(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

/** The draft in what the browser kept, only for the account that made it and as long as its year can be paid */
export function parseDraft(stored: string | null, userId: string | undefined, today = new Date()): InsuranceDraft | null {
  if (!stored || !userId) return null
  try {
    const draft: InsuranceDraft = JSON.parse(stored)
    const isUsable = draft.ownerId === userId && draft.year >= today.getFullYear() && STEPS.includes(draft.step)
    return isUsable && draft.answers ? draft : null
  } catch {
    return null
  }
}

/** The question to continue with: where the person left, or an earlier one that still needs an answer */
export function getDraftStep({ product, step, answers }: InsuranceDraft, hasContract: boolean): RequestStep {
  const problem = findProblem({ ...answers, product, hasContract })
  return STEPS[Math.min(STEPS.indexOf(step), problem ? STEPS.indexOf(problem.step) : STEPS.length - 1)]
}

export function keepInsuranceDraft(draft: InsuranceDraft) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft))
  } catch {
    // The questions also work when the browser keeps nothing
  }
  listeners.forEach((listener) => listener())
}

export function eraseInsuranceDraft() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing was kept
  }
  listeners.forEach((listener) => listener())
}
