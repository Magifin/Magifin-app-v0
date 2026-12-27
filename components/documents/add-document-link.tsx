"use client"

import { useState } from "react"
import { ArrowRight, FileText } from "lucide-react"
import { CertificateDialog } from "@/components/documents/certificate-dialog"
import { addDocument } from "@/lib/documents"
import { buildImportUrl } from "@/lib/resume-url"
import { wizardStore, type WizardAnswers } from "@/lib/wizard-store"

/** The questions whose amounts are on a certificate that Magifin can read */
const LABELS: Record<string, string> = {
  revenu: "Ajouter votre fiche de salaire 281.10 (PDF ou photo)",
  activity: "Ajouter votre fiche de dirigeant 281.20 (PDF ou photo)",
  otherIncome: "Ajouter une fiche de pension, de chômage ou de mutuelle (PDF ou photo)",
  pension: "Ajouter votre attestation d'épargne pension 281.60 (PDF ou photo)",
}

interface AddDocumentLinkProps {
  stepId: string
  answers: WizardAnswers
  taxYear: number
  simulationId?: string
}

/** Fills in the amounts of this question from a document, instead of typing them */
export function AddDocumentLink({ stepId, answers, taxYear, simulationId }: AddDocumentLinkProps) {
  const [isOpen, setIsOpen] = useState(false)
  if (!LABELS[stepId]) return null
  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-accent/10"
      >
        <FileText className="h-4 w-4 shrink-0 text-accent" />
        <span className="flex-1">{LABELS[stepId]}</span>
        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
      {isOpen && (
        <CertificateDialog
          answers={answers}
          taxYear={taxYear}
          simulationId={simulationId}
          importUrl={buildImportUrl()}
          isInQuestionnaire
          onClose={() => setIsOpen(false)}
          onApply={async (change) => wizardStore.changeAnswers(change)}
          onOpenStep={(id) => {
            setIsOpen(false)
            wizardStore.goToStep(id)
          }}
          onKeep={async (...file) => void (await addDocument(...file))}
        />
      )}
    </>
  )
}
