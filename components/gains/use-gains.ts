"use client"

import { useKeepCopy } from "@/components/documents/keep-copy"
import { useAuth } from "@/lib/auth-context"
import { getDefaultTaxYear } from "@/lib/fiscal/tax-year"
import { useDocuments } from "@/lib/use-documents"
import { useWaitingFiles } from "@/lib/use-waiting-files"
import { useWizard, wizardStore, type WizardAnswers } from "@/lib/wizard-store"
import { countGains, gainsOf, taxGains, type GainOwner, type GainTotals } from "@/lib/wizard/gains"
import { useFiscalRules } from "@/lib/wizard/use-fiscal-rules"

export const changeAnswers = (change: (answers: WizardAnswers) => WizardAnswers) => wizardStore.changeAnswers(change)

/** The sold investments of one person, with the tax on them */
export function useGains(owner: GainOwner) {
  const { answers } = useWizard().state
  const taxYear = answers.taxYear ?? getDefaultTaxYear()
  const rules = useFiscalRules(taxYear)
  const details = gainsOf(answers, owner)
  const exempt = rules?.capital_gain_exempt_max
  const rate = rules?.capital_gain_rate
  const tax = (totals: Pick<GainTotals, "net" | "held">) =>
    exempt === undefined || rate === undefined ? null : { ...taxGains(totals, exempt, rate), exempt, rate }
  return { answers, details, totals: countGains(details), tax, incomeYear: taxYear - 1 }
}

export type StatementFiles = ReturnType<typeof useStatementFiles>

/** Keeps the statements: in the account, or in this browser for a visitor */
export function useStatementFiles(answers: WizardAnswers, incomeYear: number) {
  const { user } = useAuth()
  const files = useDocuments(user !== null)
  const waiting = useWaitingFiles(answers)
  const copy = useKeepCopy(user ? files : undefined)
  return {
    keep: (file: File) => copy.keep(file, "income", incomeYear),
    /** Null when the file was deleted, or is not loaded yet */
    find: (id: string): { id: string; name: string; file?: File } | null => {
      const inBrowser = waiting?.find((one) => one.id === id)
      if (inBrowser) return { id, name: inBrowser.file.name, file: inBrowser.file }
      const inAccount = files.documents?.find((one) => one.id === id)
      return inAccount ? { id, name: inAccount.name } : null
    },
  }
}
