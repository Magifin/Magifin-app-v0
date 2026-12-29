"use client"

import { useRef, useState } from "react"
import { CheckCircle2, ExternalLink, FileUp, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AmountInput } from "@/components/wizard/amount-input"
import type { StatementFiles } from "@/components/gains/use-gains"
import { getFileProblem } from "@/lib/documents"
import { openFile } from "@/lib/open-file"
import { readGainsPaper } from "@/lib/tax-form/read-pdf"
import type { Statement } from "@/lib/wizard/gains"

const FIELDS = [
  { id: "up", label: "Total des gains", isOptional: false },
  { id: "down", label: "Total des pertes", isOptional: true },
  { id: "held", label: "Impôt déjà retenu sur ces gains", isOptional: true },
] as const

interface StatementFieldsProps {
  /** Of the investment, for a screen reader */
  label: string
  statement: Statement
  files: StatementFiles
  incomeYear: number
  isWithheld: boolean
  isMissing: boolean
  onChange: (change: Partial<Statement>) => void
}

/** The totals of one statement: read from the document, or typed */
export function StatementFields({ label, statement, files, incomeYear, isWithheld, isMissing, onChange }: StatementFieldsProps) {
  const input = useRef<HTMLInputElement>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** What to look at after reading */
  const [notes, setNotes] = useState<string[]>([])
  const file = statement.fileId ? files.find(statement.fileId) : null

  const read = async (chosen: File) => {
    setError(getFileProblem(chosen))
    if (getFileProblem(chosen)) return
    setNotes([])
    setIsBusy(true)
    try {
      const paper = await readGainsPaper(chosen)
      if (paper.year !== null && paper.year !== incomeYear) {
        throw new Error(`Ce relevé est de ${paper.year}. Ajoutez celui de ${incomeYear}.`)
      }
      onChange({
        up: paper.up ?? undefined,
        down: paper.down ?? undefined,
        held: isWithheld ? (paper.held ?? undefined) : undefined,
        fileId: undefined,
      })
      setNotes([
        paper.isSure
          ? "Comparez ces montants avec votre relevé."
          : "Magifin n'a pas trouvé tous les montants avec certitude. Complétez-les avec votre relevé.",
        ...(paper.isScan ? ["Ils viennent d'une image : vérifiez chaque chiffre."] : []),
        ...(paper.hasOtherCurrency ? ["Ce relevé contient une autre devise : indiquez vos montants en euros."] : []),
      ])
      const fileId = await files.keep(chosen)
      if (fileId) onChange({ fileId })
      else setNotes((all) => [...all, "Votre espace est plein : le document n'est pas gardé."])
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ce document n'a pas pu être lu.")
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <Button type="button" variant="outline" size="sm" disabled={isBusy} onClick={() => input.current?.click()}>
          {isBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <FileUp className="h-4 w-4" aria-hidden />}
          {isBusy ? "Lecture de votre relevé…" : file ? "Choisir un autre document" : "Ajouter mon relevé"}
        </Button>
        {!file && !notes.length && (
          <p className="mt-1.5 text-sm text-muted-foreground">PDF ou photo : Magifin remplit les montants pour vous.</p>
        )}
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf,image/jpeg,image/png,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-label={`Relevé, ${label}`}
          onChange={(e) => {
            const chosen = e.target.files?.[0]
            e.target.value = "" // The same file can be chosen again
            if (chosen) void read(chosen)
          }}
        />
      </div>
      {(file || notes.length > 0) && (
        <div role="status" className="space-y-1 text-sm text-foreground">
          {file && (
            <p className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
              <span className="min-w-0">
                Relevé ajouté :{" "}
                <OpenLink file={file} />
              </span>
            </p>
          )}
          {notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="grid items-end gap-x-6 gap-y-4 sm:grid-cols-2">
        {FIELDS.filter(({ id }) => id !== "held" || isWithheld).map(({ id, label: name, isOptional }) => (
          <div key={id}>
            <p className="mb-1.5 text-sm font-medium text-foreground">
              {name}
              {isOptional && <span className="font-normal text-muted-foreground"> (facultatif)</span>}
            </p>
            <AmountInput
              value={statement[id]}
              onChange={(value) => onChange({ [id]: value })}
              isMissing={isMissing && !isOptional}
              aria-label={`${label}, ${name}`}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

const LINK = "cursor-pointer text-left font-medium break-all text-primary underline underline-offset-4 hover:no-underline"

function OpenLink({ file }: { file: NonNullable<ReturnType<StatementFiles["find"]>> }) {
  const content = (
    <>
      {file.name}
      <ExternalLink className="ml-1 inline h-3.5 w-3.5 align-[-2px]" aria-hidden />
      <span className="sr-only"> (ouvrir)</span>
    </>
  )
  const waiting = file.file
  return waiting ? (
    <button type="button" onClick={() => openFile(waiting)} className={LINK}>
      {content}
    </button>
  ) : (
    <a href={`/api/documents/${file.id}/file`} target="_blank" rel="noopener noreferrer" className={LINK}>
      {content}
    </a>
  )
}
