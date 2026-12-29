"use client"

import { useState } from "react"
import { FileUp } from "lucide-react"
import { CertificateDialog } from "@/components/documents/certificate-dialog"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth-context"
import { buildImportUrl } from "@/lib/resume-url"
import { useDocuments } from "@/lib/use-documents"
import { readsPayslips } from "@/lib/wizard/payslip"
import { wizardStore, type WizardAnswers } from "@/lib/wizard-store"

/** The questions whose amounts are on a certificate that Magifin can read */
const CERTIFICATES = {
  revenu: { name: "Votre fiche de salaire 281.10", button: "Ajouter ma fiche" },
  activity: { name: "Vous avez une société\u00A0? Votre fiche 281.20", button: "Ajouter ma fiche" },
  otherIncome: { name: "Votre fiche de pension, de chômage ou de mutuelle", button: "Ajouter ma fiche" },
  pension: { name: "Votre attestation d'épargne pension 281.60", button: "Ajouter mon attestation" },
}

export interface AddDocumentProps {
  stepId: keyof typeof CERTIFICATES
  answers: WizardAnswers
  taxYear: number
  simulationId?: string
}

/** Fills in the amounts of this question from a document, instead of typing them */
export function AddDocument({ stepId, answers, taxYear, simulationId }: AddDocumentProps) {
  const { user } = useAuth()
  const files = useDocuments(user !== null)
  const [isOpen, setIsOpen] = useState(false)
  const { name, button } =
    stepId === "revenu" && readsPayslips(taxYear)
      ? { name: "Votre fiche annuelle 281.10, ou une fiche de paie du mois", button: "Ajouter ma fiche" }
      : CERTIFICATES[stepId]
  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-xl border border-border bg-card p-4">
        <div className="min-w-0 flex-1 basis-60">
          <p className="font-medium text-foreground">{name}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            En PDF ou en photo. Magifin remplit les montants à votre place.
          </p>
        </div>
        <Button onClick={() => setIsOpen(true)}>
          <FileUp className="mr-2 h-4 w-4" />
          {button}
        </Button>
      </div>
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
          files={user ? files : undefined}
        />
      )}
    </>
  )
}
