"use client"

import { useState } from "react"
import { ExternalLink, Printer } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { FilingGuide as Guide, GuideLine } from "@/lib/fiscal/belgium/report-types"
import { officialFormUrl } from "@/lib/official-form"
import { cn } from "@/lib/utils"

type Oldest = "you" | "partner"

function Cell({ code, value }: { code: string; value: string | null }) {
  if (value === null) return <span className="text-muted-foreground">Laisser vide</span>
  return (
    <>
      <span className="block text-sm tabular-nums text-muted-foreground">{code}</span>
      <span className="block font-semibold tabular-nums text-card-foreground">{value}</span>
    </>
  )
}

/** For a couple, the oldest of the two fills in the left column */
function columnsOf(line: GuideLine, oldest: Oldest) {
  if (!line.rightCode) return { left: line.you, right: null }
  return oldest === "you" ? { left: line.you, right: line.partner } : { left: line.partner, right: line.you }
}

/** Opens the official document at this page, in a new tab */
function FormPageLink({ filingYear, part, page }: { filingYear: number; part: number; page: number }) {
  const url = officialFormUrl(filingYear, part, page)
  if (!url) return null
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Voir la page ${page} de la partie ${part} du document officiel (nouvel onglet)`}
      className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-primary underline underline-offset-2 print:hidden"
    >
      Voir la page {page}
      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
    </a>
  )
}

/** Every line to copy into the declaration, in the order of the form */
export function FilingGuide({ guide }: { guide: Guide }) {
  const [oldest, setOldest] = useState<Oldest>("you")
  const { sections, isCouple, manual, filingYear } = guide

  return (
    <section id="declaration" className="print-area mb-6 scroll-mt-6 rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-card-foreground">
            Remplir votre déclaration {filingYear}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Dans MyMinfin, ouvrez Tax-on-web. Cherchez le cadre, puis le code, et recopiez le montant. Les pages sont
            celles du document préparatoire officiel. Si un montant est déjà prérempli, comparez-le avec votre fiche.
          </p>
        </div>
        <Button variant="outline" size="sm" className="print:hidden" onClick={() => window.print()}>
          <Printer className="mr-2 h-4 w-4" />
          Imprimer ou garder en PDF
        </Button>
      </div>

      {isCouple && (
        <fieldset className="mt-5 print:hidden rounded-xl bg-muted/50 p-4">
          <legend className="sr-only">La personne la plus âgée</legend>
          <p className="text-sm font-medium text-card-foreground">Qui est la personne la plus âgée ?</p>
          <p className="mt-1 text-sm text-muted-foreground">Elle remplit la colonne de gauche.</p>
          <div className="mt-3 flex gap-2">
            {(["you", "partner"] as const).map((person) => (
              <button
                key={person}
                type="button"
                aria-pressed={oldest === person}
                onClick={() => setOldest(person)}
                className={cn(
                  "rounded-lg border px-4 py-2 text-sm font-medium",
                  oldest === person ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
                )}
              >
                {person === "you" ? "Vous" : "Votre partenaire"}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="mt-6 space-y-6">
        {sections.map((section) => (
          <div key={`${section.part}-${section.page}-${section.frame}`} className="break-inside-avoid">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg bg-muted px-4 py-2 text-sm">
              <h3 className="font-semibold text-foreground">
                Partie {section.part}, page {section.page}, cadre {section.frame} : {section.title}
              </h3>
              <FormPageLink filingYear={filingYear} part={section.part} page={section.page} />
            </div>
            <ul>
              {section.lines.map((line) => {
                const { left, right } = columnsOf(line, oldest)
                return (
                  <li
                    key={line.leftCode}
                    className="grid gap-x-4 gap-y-2 border-b border-border/60 px-4 py-3 last:border-b-0 sm:grid-cols-[1fr_auto]"
                  >
                    <div>
                      <p className="text-sm font-medium text-card-foreground">{line.label}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">Rubrique {line.rubric}</p>
                      {line.note && <p className="mt-1 text-xs text-muted-foreground">{line.note}</p>}
                    </div>
                    <div className={cn("grid gap-4", isCouple && "grid-cols-2")}>
                      <div className="min-w-32 sm:text-right">
                        {isCouple && line.rightCode && <p className="text-xs text-muted-foreground">Gauche</p>}
                        <Cell code={line.leftCode} value={left} />
                      </div>
                      {isCouple && (
                        <div className="min-w-32 sm:text-right">
                          {line.rightCode && (
                            <>
                              <p className="text-xs text-muted-foreground">Droite</p>
                              <Cell code={line.rightCode} value={right} />
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-6 break-inside-avoid rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
        <h3 className="text-sm font-semibold text-foreground">À compléter vous-même</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {manual.map(({ text, part, page }) => (
            <li key={text}>
              {text} {part && page && <FormPageLink filingYear={filingYear} part={part} page={page} />}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
