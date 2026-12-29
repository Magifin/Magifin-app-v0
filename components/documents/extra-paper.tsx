"use client"

import { useRef, useState } from "react"
import { CheckCircle2, ExternalLink, FileUp, Loader2 } from "lucide-react"
import { Choice } from "@/components/documents/choice"
import { Button } from "@/components/ui/button"
import { openFile } from "@/lib/open-file"
import type { Payslip } from "@/lib/tax-form/extract-payslip"
import { readIncomePaper } from "@/lib/tax-form/read-pdf"
import { amountsOfPaper, type ExtraId, type PayslipAnswers } from "@/lib/wizard/payslip"

interface ExtraPaperProps {
  label: string
  /** Of the payment, for the texts */
  name: string
  id: ExtraId
  incomeYear: number
  /** The amounts of a usual month */
  usual: PayslipAnswers["amounts"]
  /** The holiday fund of a blue-collar worker never pays a salary */
  canHoldSalary: boolean
  /** The payslip that was added, to open it again */
  file: File | undefined
  /** The amounts are already read, for example on the payslip of the salary */
  isRead: boolean
  onRead: (amounts: { taxable: number | null; withheld: number | null }) => void
  onFile: (file: File) => void
}

/** Reads the payslip of holiday pay or a bonus, so that nobody has to copy its amounts */
export function ExtraPaper({ label, name, id, incomeYear, usual, canHoldSalary, file, isRead, onRead, onFile }: ExtraPaperProps) {
  const input = useRef<HTMLInputElement>(null)
  const [paper, setPaper] = useState<{ payslip: Payslip; isScan: boolean } | null>(null)
  const [withSalary, setWithSalary] = useState<boolean | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isIncomplete, setIsIncomplete] = useState(false)

  const fill = (payslip: Payslip, holdsSalary: boolean) => {
    const amounts = amountsOfPaper(payslip, holdsSalary, usual)
    setIsIncomplete(amounts.taxable === null || amounts.withheld === null)
    onRead(amounts)
  }

  const read = async (chosen: File) => {
    setError(null)
    setIsBusy(true)
    try {
      const reading = await readIncomePaper(chosen)
      if (!("payslip" in reading)) {
        throw new Error("C'est une fiche annuelle : elle contient déjà toute l'année. Choisissez « Autre document » pour l'ajouter.")
      }
      const { payslip } = reading
      if (payslip.year !== null && payslip.year !== incomeYear) {
        throw new Error(`Cette fiche est de ${payslip.year}. Ajoutez celle d'un paiement reçu en ${incomeYear}.`)
      }
      if (payslip.extra?.id && payslip.extra.id !== id) {
        throw new Error("Le paiement à part sur cette fiche est un autre paiement. Vérifiez que c'est la bonne fiche.")
      }
      setPaper({ payslip, isScan: reading.isScan })
      setWithSalary(null)
      setIsIncomplete(false)
      onFile(chosen)
      if (payslip.extra || !canHoldSalary) fill(payslip, false)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ce document n'a pas pu être lu.")
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div className="mt-3 space-y-3">
      {file && (
        <p role="status" className="flex items-start gap-2 text-sm text-foreground">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
          <span className="min-w-0 break-words">
            Fiche ajoutée :{" "}
            <button
              type="button"
              onClick={() => openFile(file)}
              className="cursor-pointer text-left font-medium break-all text-primary underline underline-offset-4 hover:no-underline"
            >
              {file.name}
              <ExternalLink className="ml-1 inline h-3.5 w-3.5 align-[-2px]" aria-hidden />
              <span className="sr-only"> (ouvrir)</span>
            </button>
            {paper?.isScan && ". Ces montants viennent d'une image : comparez chaque chiffre."}
          </span>
        </p>
      )}
      {paper && canHoldSalary && !paper.payslip.extra && (
        <Choice
          legend="Votre salaire du mois est-il aussi sur cette fiche&nbsp;?"
          name={`${id}-salary`}
          options={[
            { value: "yes", label: "Oui, tout est ensemble" },
            { value: "no", label: "Non, seulement ce paiement" },
          ]}
          value={withSalary === null ? null : withSalary ? "yes" : "no"}
          onChange={(value) => {
            setWithSalary(value === "yes")
            fill(paper.payslip, value === "yes")
          }}
        />
      )}
      {isIncomplete && (
        <p className="text-sm text-foreground">
          Magifin n&apos;a pas trouvé tous les montants avec certitude. Vérifiez votre réponse, ou complétez-les ci-dessus avec votre fiche.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button variant="outline" size="sm" disabled={isBusy} onClick={() => input.current?.click()}>
        {isBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}
        {isBusy ? "Lecture de votre fiche…" : file || isRead ? "Choisir une autre fiche" : label}
      </Button>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf,image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-label={`${name}, fiche de ce paiement`}
        onChange={(e) => {
          const chosen = e.target.files?.[0]
          e.target.value = "" // The same file can be chosen again
          if (chosen) void read(chosen)
        }}
      />
    </div>
  )
}
