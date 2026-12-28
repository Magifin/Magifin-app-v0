"use client"

import Link from "next/link"
import { FileUp, Pencil } from "lucide-react"
import { listAnswers } from "@/lib/answer-summary"
import { buildImportUrl, buildResumeUrl } from "@/lib/resume-url"
import { useMunicipalityName } from "@/lib/use-municipality-name"
import { getPages } from "@/lib/wizard/pages"
import type { WizardAnswers } from "@/lib/wizard-store"

interface AnswerListProps {
  answers: WizardAnswers
  simulationId?: string
}

const FromDocument = () => <span className="block text-xs text-accent">Lu dans votre déclaration</span>

/**
 * Every answer behind the result, also the amounts that came from an imported declaration. Grouped like the
 * questionnaire, so that "Modifier" opens the page where these answers are given.
 */
export function AnswerList({ answers, simulationId }: AnswerListProps) {
  const lines = listAnswers(answers, useMunicipalityName(answers.municipality, answers.taxYear))
  const pages = getPages(answers).map((page) => ({
    ...page,
    url: buildResumeUrl(page.stepIds[0], simulationId),
    lines: lines.filter(({ stepId }) => page.stepIds.includes(stepId)),
  }))
  const empty = pages.filter((page) => page.lines.length === 0)

  return (
    <div className="pb-6">
      <div className="gap-x-10 sm:columns-2">
        {pages
          .filter((page) => page.lines.length > 0)
          .map((page) => {
            const isAllFromDocument = page.lines.every((line) => line.isFromDocument)
            return (
              <section key={page.id} className="break-inside-avoid pb-6">
                <div className="flex items-center justify-between gap-4 border-b border-border pb-1">
                  <h3 className="font-semibold text-card-foreground">
                    {page.name}
                    {isAllFromDocument && <FromDocument />}
                  </h3>
                  <Link
                    href={page.url}
                    aria-label={`Modifier : ${page.name}`}
                    className="flex min-h-10 shrink-0 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                    Modifier
                  </Link>
                </div>
                <dl>
                  {page.lines.map(({ stepId, label, value, isFromDocument }) => (
                    <div key={`${stepId} ${label}`} className="flex items-baseline justify-between gap-4 pt-2.5 text-sm">
                      <dt className="text-muted-foreground">
                        {label}
                        {isFromDocument && !isAllFromDocument && <FromDocument />}
                      </dt>
                      <dd className="shrink-0 text-right font-medium text-card-foreground">{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )
          })}
      </div>
      {empty.length > 0 && (
        <div className="border-t border-border pt-4">
          <p className="text-sm text-muted-foreground">Vous n&apos;avez rien indiqué ici :</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {empty.map((page) => (
              <Link
                key={page.id}
                href={page.url}
                aria-label={`Compléter : ${page.name}`}
                className="flex min-h-10 items-center rounded-lg border border-border px-3 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-muted/50"
              >
                {page.name}
              </Link>
            ))}
          </div>
        </div>
      )}
      {/* A visitor finds their documents on the page itself */}
      {simulationId && (
        <Link
          href={buildImportUrl(simulationId, "folder")}
          className="mt-5 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          <FileUp className="h-4 w-4" aria-hidden />
          {answers.importedYear ? "Remplacer" : "Ajouter"} ma déclaration MyMinfin (PDF)
        </Link>
      )}
    </div>
  )
}
