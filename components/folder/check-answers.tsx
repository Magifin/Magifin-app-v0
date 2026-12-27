"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { ArrowRight, CircleAlert, Loader2, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AmountInput } from "@/components/wizard/amount-input"
import type { AmountEdit, EditAmount } from "@/lib/answer-edit"
import { reviewAnswers, type ReviewRow } from "@/lib/answer-review"
import { formatCents } from "@/lib/formatMoney"
import { buildResumeUrl } from "@/lib/resume-url"
import { isCouple, type WizardAnswers } from "@/lib/wizard-store"
import { cn } from "@/lib/utils"

/** The answers only hold the code of the municipality */
function useMunicipalityName({ municipality, taxYear }: WizardAnswers): string | undefined {
  const [name, setName] = useState<string>()
  useEffect(() => {
    if (!municipality || !taxYear) return
    const controller = new AbortController()
    fetch(`/api/tax/municipalities?year=${taxYear}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data: { municipalities?: { ins_code: string; name: string }[] }) =>
        setName(data.municipalities?.find(({ ins_code }) => ins_code === municipality)?.name),
      )
      .catch(() => {}) // The rest of the list is still useful
    return () => controller.abort()
  }, [municipality, taxYear])
  return name
}

const COLUMNS = "grid-cols-[minmax(0,1fr)_4.75rem_4.75rem_2.75rem] sm:grid-cols-[minmax(0,1fr)_9rem_9rem_2.75rem]"

const PersonValue = ({ value, isMissing }: { value: string | null | undefined; isMissing?: boolean }) => (
  <span
    className={cn(
      "text-right tabular-nums",
      isMissing ? "font-semibold text-amber-800" : value ? "font-semibold text-foreground" : "text-muted-foreground",
    )}
  >
    {isMissing ? "À compléter" : (value ?? "Aucun")}
  </span>
)

interface AmountFormProps {
  name: string
  edit: AmountEdit
  onSave: EditAmount
  onClose: () => void
}

/** Changes the amounts of one line, for one or two people. Stays open until the new result is there. */
function AmountForm({ name, edit, onSave, onClose }: AmountFormProps) {
  const [boxes, setBoxes] = useState(edit.boxes)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => form.current?.querySelector("input")?.select(), [])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (isSaving || form.current?.querySelector("[aria-invalid=true]")) return
    if (boxes.every(({ value }, i) => (value ?? 0) === (edit.boxes[i].value ?? 0))) return onClose()
    setIsSaving(true)
    setError(null)
    try {
      await onSave(edit.id, boxes)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Le montant n'a pas pu être enregistré. Réessayez.")
      setIsSaving(false)
    }
  }

  return (
    <form
      ref={form}
      onSubmit={(event) => void save(event)}
      onKeyDown={(event) => event.key === "Escape" && !isSaving && onClose()}
      className="py-3"
    >
      <fieldset disabled={isSaving} className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <legend className="sr-only">Modifier : {name}</legend>
        <div className="max-w-sm self-center">
          <p className="font-medium text-foreground">{name}</p>
          {edit.help && <p className="mt-0.5 text-sm text-muted-foreground">{edit.help}</p>}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-3">
          {boxes.map(({ person, value }, i) => (
            <label key={person ?? "household"} className="block">
              {boxes.length > 1 && (
                <span className="mb-1 block text-sm font-semibold text-muted-foreground">
                  {person === "partner" ? "Partenaire" : "Vous"}
                </span>
              )}
              <AmountInput
                aria-label={boxes.length > 1 ? `${name}, ${person === "partner" ? "partenaire" : "vous"}` : name}
                value={value}
                unit={edit.unit}
                integer={edit.unit !== "€" && edit.unit !== "%"}
                max={edit.unit === "%" ? 100 : undefined}
                onChange={(next) => setBoxes((all) => all.map((box, j) => (j === i ? { ...box, value: next } : box)))}
              />
            </label>
          ))}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <Button type="button" variant="ghost" className="h-11" disabled={isSaving} onClick={onClose}>
          Annuler
        </Button>
        <Button type="submit" className="h-11" disabled={isSaving}>
          {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
          {isSaving ? "Calcul en cours…" : "Enregistrer"}
        </Button>
      </div>
    </form>
  )
}

interface RowProps {
  row: ReviewRow
  showSource: boolean
  /** The question itself, for answers that can change which questions are asked */
  editUrl: string
  /** Shown under the line that was just changed */
  savedText: string | null
  onEditAmount: EditAmount
}

function Row({ row, showSource, editUrl, savedText, onEditAmount }: RowProps) {
  const [isEditing, setIsEditing] = useState(false)
  const pencil = useRef<HTMLButtonElement>(null)
  const isPersonal = row.value === undefined
  // Back to where the keyboard was
  const wasEditing = useRef(false)
  useEffect(() => {
    if (wasEditing.current && !isEditing) pencil.current?.focus()
    wasEditing.current = isEditing
  }, [isEditing])
  // The new amounts and their result arrive together
  const amounts = JSON.stringify(row.edit?.boxes)
  const [shownAmounts, setShownAmounts] = useState(amounts)
  if (amounts !== shownAmounts) {
    setShownAmounts(amounts)
    setIsEditing(false)
  }

  if (isEditing && row.edit) {
    return (
      <li className="border-b border-border">
        <AmountForm name={row.name} edit={row.edit} onSave={onEditAmount} onClose={() => setIsEditing(false)} />
      </li>
    )
  }
  const pencilClass =
    "flex h-11 w-11 items-center justify-center rounded-full text-primary transition-colors hover:bg-accent/15"
  return (
    <li
      className={cn(
        "grid items-center gap-x-2.5 border-b border-border py-1 text-sm sm:gap-x-4 sm:text-base",
        isPersonal ? COLUMNS : "grid-cols-[minmax(0,1fr)_minmax(0,auto)_2.75rem]",
      )}
    >
      <span className="py-2 font-medium text-foreground">
        {row.name}
        {showSource && row.isFromDocument && (
          <span className="block text-xs font-normal text-muted-foreground">Lu dans vos documents</span>
        )}
      </span>
      {isPersonal ? (
        <>
          <PersonValue value={row.you} isMissing={row.missingFor?.includes("you")} />
          <PersonValue value={row.partner} isMissing={row.missingFor?.includes("partner")} />
        </>
      ) : (
        <span
          className={cn(
            "flex items-center justify-end gap-1.5 text-right tabular-nums",
            row.state === "none" ? "text-muted-foreground" : "font-semibold text-foreground",
            row.state === "missing" && "text-amber-800",
          )}
        >
          {row.state === "missing" && <CircleAlert className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />}
          {row.value}
        </span>
      )}
      {row.edit ? (
        <button
          ref={pencil}
          type="button"
          aria-label={`Modifier : ${row.name}`}
          title="Modifier ici"
          onClick={() => setIsEditing(true)}
          className={pencilClass}
        >
          <Pencil className="h-4 w-4" aria-hidden />
        </button>
      ) : (
        <Link
          href={editUrl}
          aria-label={`Modifier dans le questionnaire : ${row.name}`}
          title="Modifier dans le questionnaire"
          className={pencilClass}
        >
          <Pencil className="h-4 w-4" aria-hidden />
        </Link>
      )}
      {row.note && <p className="col-span-full pb-2 text-sm text-amber-800">{row.note}</p>}
      {savedText && (
        <p role="status" className="col-span-full pb-2 text-sm font-semibold text-primary">
          {savedText}
        </p>
      )}
    </li>
  )
}

interface CheckAnswersProps {
  answers: WizardAnswers
  balance: number
  simulationId: string
  hasForeignAccounts: boolean | null
  /** Someone wanted to continue without answering the last question */
  isQuestionOpen: boolean
  onForeignAccounts: (value: boolean | null) => void
  onEditAmount: EditAmount
  onConfirm: () => void
}

/** Everything someone declares on one page, to correct before filling in the official form */
export function CheckAnswers({
  answers,
  balance,
  simulationId,
  hasForeignAccounts,
  isQuestionOpen,
  onForeignAccounts,
  onEditAmount,
  onConfirm,
}: CheckAnswersProps) {
  const topics = reviewAnswers(answers, useMunicipalityName(answers))
  const [savedRow, setSavedRow] = useState<string | null>(null)
  const balanceLabel = balance < 0 ? "montant estimé à payer" : "remboursement estimé"
  const headingClass = "font-[family-name:var(--font-heading)] text-lg font-bold text-foreground"
  return (
    <div>
      <h2 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-foreground">
        Relisez votre déclaration
      </h2>
      <p className="mt-2 max-w-xl text-muted-foreground">
        Voici tout ce que vous avez indiqué, au même endroit. Un montant n&apos;est pas juste ? Cliquez sur le
        crayon pour le changer ici. Votre questionnaire et votre résultat suivent.
      </p>

      {topics.map(({ title, source, hasColumns, rows }) => (
        <section key={title} className="mt-9">
          <div className="border-b-2 border-primary pb-2">
            <h3 className={headingClass}>{title}</h3>
            {source && <p className="text-sm text-muted-foreground">{source}</p>}
          </div>
          {hasColumns && (
            <div className={cn("grid gap-x-2.5 pt-3 text-sm font-semibold text-muted-foreground sm:gap-x-4", COLUMNS)}>
              <span className="col-start-2 text-right">Vous</span>
              <span className="text-right">Partenaire</span>
            </div>
          )}
          <ul>
            {rows.map((row) => {
              const key = `${row.stepId} ${row.name}`
              return (
                <Row
                  key={`${key} ${row.state}`}
                  row={row}
                  showSource={source === null}
                  editUrl={buildResumeUrl(row.stepId, simulationId, "remplir")}
                  savedText={savedRow === key ? `Enregistré. Nouveau ${balanceLabel} : ${formatCents(balance)}` : null}
                  onEditAmount={async (id, boxes) => {
                    await onEditAmount(id, boxes)
                    setSavedRow(key)
                  }}
                />
              )
            })}
          </ul>
        </section>
      ))}

      <section id="foreign-accounts" className="mt-9">
        <h3 className={cn("border-b-2 border-primary pb-2", headingClass)}>À l&apos;étranger</h3>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-border py-4">
          {hasForeignAccounts === null ? (
            <>
              <div className="max-w-md">
                <p className="flex items-center gap-2 font-semibold text-amber-800">
                  <CircleAlert className="h-5 w-5 shrink-0 text-amber-600" aria-hidden />
                  Il reste 1 question
                </p>
                <p className="mt-1 font-medium text-foreground">
                  Avez-vous un compte ou une assurance-vie à l&apos;étranger ?
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Par exemple dans une banque en ligne étrangère. Comptez aussi{" "}
                  {isCouple(answers) ? "votre partenaire et vos enfants mineurs" : "vos enfants mineurs"}.
                </p>
              </div>
              <div className="flex gap-2">
                {[true, false].map((value) => (
                  <Button
                    key={String(value)}
                    variant="outline"
                    className="h-11 min-w-19 border-primary text-primary"
                    onClick={() => onForeignAccounts(value)}
                  >
                    {value ? "Oui" : "Non"}
                  </Button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div>
                <p className="font-medium text-foreground">Compte ou assurance-vie à l&apos;étranger</p>
                <button
                  type="button"
                  className="min-h-8 text-sm font-semibold text-primary hover:underline"
                  onClick={() => onForeignAccounts(null)}
                >
                  Changer ma réponse
                </button>
              </div>
              <span className="font-semibold text-foreground">{hasForeignAccounts ? "Oui" : "Non"}</span>
            </>
          )}
        </div>
      </section>

      <section className="mt-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <p className="text-muted-foreground">
            Avec ces réponses, {balanceLabel}
          </p>
          <p
            className={cn(
              "font-[family-name:var(--font-heading)] text-4xl font-extrabold tracking-tight whitespace-nowrap sm:text-5xl",
              balance < 0 ? "text-destructive" : "text-amount",
            )}
          >
            {formatCents(balance)}
          </p>
        </div>
        <div>
          <Button size="lg" className="h-12" onClick={onConfirm}>
            Tout est correct, continuer
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
          {isQuestionOpen && hasForeignAccounts === null && (
            <p role="alert" className="mt-2 text-sm font-semibold text-amber-800">
              Répondez d&apos;abord à la question sur l&apos;étranger.
            </p>
          )}
        </div>
      </section>
    </div>
  )
}
