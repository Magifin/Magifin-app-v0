"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, CircleAlert, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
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

const PersonValue = ({ value }: { value: string | null | undefined }) => (
  <span className={cn("text-right tabular-nums", value ? "font-semibold text-foreground" : "text-muted-foreground")}>
    {value ?? "Aucun"}
  </span>
)

function Row({ row, showSource, editUrl }: { row: ReviewRow; showSource: boolean; editUrl: string }) {
  const isPersonal = row.value === undefined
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
          <PersonValue value={row.you} />
          <PersonValue value={row.partner} />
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
      <Link
        href={editUrl}
        aria-label={`Modifier : ${row.name}`}
        title="Modifier"
        className="flex h-11 w-11 items-center justify-center rounded-full text-primary transition-colors hover:bg-accent/15"
      >
        <Pencil className="h-4 w-4" aria-hidden />
      </Link>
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
  onConfirm,
}: CheckAnswersProps) {
  const topics = reviewAnswers(answers, useMunicipalityName(answers))
  const headingClass = "font-[family-name:var(--font-heading)] text-lg font-bold text-foreground"
  return (
    <div>
      <h2 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-foreground">
        Relisez votre déclaration
      </h2>
      <p className="mt-2 max-w-xl text-muted-foreground">
        Voici tout ce que vous avez indiqué, au même endroit. Corrigez ce qui n&apos;est pas juste avant de remplir
        MyMinfin.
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
            {rows.map((row) => (
              <Row
                key={`${row.stepId} ${row.name} ${row.state}`}
                row={row}
                showSource={source === null}
                editUrl={buildResumeUrl(row.stepId, simulationId, "remplir")}
              />
            ))}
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
            Avec ces réponses, {balance < 0 ? "montant estimé à payer" : "remboursement estimé"}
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
