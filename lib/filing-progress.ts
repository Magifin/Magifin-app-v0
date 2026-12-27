import type { GuideLine, GuideState, ManualPart } from "@/lib/fiscal/belgium/report-types"

/** The part of the form about accounts and life insurance abroad */
export const FOREIGN_ACCOUNTS = "foreignAccounts"

/**
 * How far someone is with one declaration. Saved next to the answers of the simulation, but it is not
 * one of them: nothing here changes the tax.
 */
export interface FilingProgress {
  /** The answers were read again and confirmed. False again as soon as one of them is saved. */
  isChecked: boolean
  /** An account or a life insurance abroad. Null while the question is open. */
  hasForeignAccounts: boolean | null
  /** The oldest of a couple fills in the left column */
  oldest: "you" | "partner"
  /** The lines already copied, see `lineKey` */
  copied: string[]
  /** This person says that the declaration was sent in MyMinfin, see `isDeclarationSent` */
  isSent?: boolean
}

export const NO_PROGRESS: FilingProgress = { isChecked: false, hasForeignAccounts: null, oldest: "you", copied: [] }

/** Changed answers have to be checked again, and then sent again too */
export const isDeclarationSent = ({ isChecked, isSent }: FilingProgress) => isChecked && Boolean(isSent)

/** More lines than the form has */
const MAX_COPIED = 300
const MAX_KEY_LENGTH = 120

/** Progress received from a browser. Null when it is not valid. */
export function readFilingProgress(value: unknown): FilingProgress | null {
  if (typeof value !== "object" || value === null) return null
  const { isChecked, hasForeignAccounts, oldest, copied, isSent = false } = value as Record<string, unknown>
  if (typeof isChecked !== "boolean") return null
  if (typeof isSent !== "boolean") return null
  if (hasForeignAccounts !== null && typeof hasForeignAccounts !== "boolean") return null
  if (oldest !== "you" && oldest !== "partner") return null
  if (!Array.isArray(copied) || copied.length > MAX_COPIED) return null
  if (!copied.every((key) => typeof key === "string" && key.length <= MAX_KEY_LENGTH)) return null
  return { isChecked, hasForeignAccounts, oldest, copied: [...new Set<string>(copied)], isSent }
}

/** The amounts are part of the key: a line that changes afterwards has to be copied again */
export const lineKey = ({ leftCode, you, partner }: GuideLine) => `${leftCode} ${you ?? ""}/${partner ?? ""}`
export const manualKey = ({ id }: ManualPart) => `manual ${id}`

/** What this person has to complete without an amount from Magifin */
export const manualPartsFor = (manual: ManualPart[], progress: FilingProgress) =>
  manual.filter(({ id }) => id !== FOREIGN_ACCOUNTS || progress.hasForeignAccounts)

/** How many lines there are to copy, and how many are done */
export function countLines(guide: GuideState, progress: FilingProgress): { total: number; done: number } {
  if (guide.status === "unavailable") return { total: 0, done: 0 }
  if (guide.status === "locked") {
    return { total: guide.lineCount + (progress.hasForeignAccounts ? 1 : 0), done: 0 }
  }
  const keys = [
    ...guide.sections.flatMap(({ lines }) => lines.map(lineKey)),
    ...manualPartsFor(guide.manual, progress).map(manualKey),
  ]
  return { total: keys.length, done: keys.filter((key) => progress.copied.includes(key)).length }
}
