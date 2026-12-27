"use client"

import { useState, type ReactNode } from "react"
import { Check, Copy, ExternalLink, Printer } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { FilingGuide as Guide, GuideLine } from "@/lib/fiscal/belgium/report-types"
import { countLines, isDeclarationSent, lineKey, manualKey, manualPartsFor, type FilingProgress } from "@/lib/filing-progress"
import { MYMINFIN_URL } from "@/lib/myminfin"
import { officialFormUrl } from "@/lib/official-form"
import { cn } from "@/lib/utils"

/** An amount to paste into the official form, without the dots between the thousands */
function CopyAmount({ code, value }: { code: string; value: string }) {
  const [isCopied, setIsCopied] = useState(false)
  const Icon = isCopied ? Check : Copy
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value.replaceAll(".", ""))
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), 1500)
    } catch {
      // The browser refused: the amount can still be typed
    }
  }
  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={isCopied ? "Copié" : `Copier ${value} pour le code ${code}`}
      title={isCopied ? "Copié" : "Copier"}
      className="-mr-1.5 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-1.5 font-semibold text-card-foreground transition-colors hover:bg-accent/15"
    >
      {value}
      <Icon className="h-3.5 w-3.5 shrink-0 text-primary print:hidden" aria-hidden />
    </button>
  )
}

function Cell({ code, value }: { code: string; value: string | null }) {
  return (
    <span className="text-right tabular-nums">
      <span className="block text-sm text-muted-foreground">{code}</span>
      {value === null ? (
        <span className="block text-sm text-muted-foreground">Laisser vide</span>
      ) : value.includes(",") ? (
        <CopyAmount code={code} value={value} />
      ) : (
        <span className="block font-semibold text-card-foreground">{value}</span>
      )}
    </span>
  )
}

/** For a couple, the oldest of the two fills in the left column */
function columnsOf(line: GuideLine, oldest: FilingProgress["oldest"]) {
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
      className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold whitespace-nowrap text-primary underline underline-offset-2 print:hidden"
    >
      Voir la page {page}
      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
    </a>
  )
}

function Section({ title, link, children }: { title: string; link?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-8 break-inside-avoid">
      <div className="flex flex-wrap items-center justify-between gap-x-4 border-b-2 border-primary">
        <h3 className="py-2 font-[family-name:var(--font-heading)] font-bold text-foreground">{title}</h3>
        {link}
      </div>
      <ul>{children}</ul>
    </section>
  )
}

interface LineProps {
  isDone: boolean
  onToggle: () => void
  label: string
  /** What a tick means for this line */
  doneLabel: string
  notes?: (string | undefined)[]
  /** The amounts, or a link to the page */
  children?: ReactNode
}

function Line({ isDone, onToggle, label, doneLabel, notes = [], children }: LineProps) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 border-b border-border py-2 sm:flex-nowrap sm:gap-x-6">
      <div className={cn("min-w-0 flex-1 transition-opacity", isDone && "opacity-60 print:opacity-100")}>
        <p className="font-medium text-card-foreground">{label}</p>
        {notes.filter(Boolean).map((note) => (
          <p key={note} className="text-xs text-muted-foreground">
            {note}
          </p>
        ))}
      </div>
      {/* On a phone, the amounts get their own line */}
      {children && <div className="order-3 flex w-full justify-end sm:order-none sm:w-auto">{children}</div>}
      <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-sm font-semibold text-primary sm:w-28">
        <input
          type="checkbox"
          checked={isDone}
          onChange={onToggle}
          aria-label={`${doneLabel} : ${label}`}
          className="h-5 w-5 shrink-0 accent-primary"
        />
        {doneLabel}
      </label>
    </li>
  )
}

interface FilingGuideProps {
  guide: Guide
  progress: FilingProgress
  onChange: (changes: Partial<FilingProgress>) => void
}

/** Every line to copy into the declaration, in the order of the form, to tick one by one */
export function FilingGuide({ guide, progress, onChange }: FilingGuideProps) {
  const { sections, isCouple, filingYear } = guide
  const { oldest, copied } = progress
  const manual = manualPartsFor(guide.manual, progress)
  const { done, total } = countLines(guide, progress)

  const lineProps = (key: string) => ({
    isDone: copied.includes(key),
    onToggle: () =>
      onChange({ copied: copied.includes(key) ? copied.filter((other) => other !== key) : [...copied, key] }),
  })

  return (
    <div className="print-area">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-lg">
          <h2 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-card-foreground">
            Recopiez dans MyMinfin
          </h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-foreground marker:font-semibold marker:text-primary">
            <li>Ouvrez votre déclaration {filingYear} dans MyMinfin (Tax-on-web).</li>
            <li>Ici, cliquez sur un montant pour le copier. Dans MyMinfin, collez-le à côté du même code.</li>
            <li>Revenez ici et cochez « Recopié ». Passez à la ligne suivante.</li>
          </ol>
          <p className="mt-3 text-sm text-muted-foreground">
            Si un montant est déjà prérempli, comparez-le avec le vôtre. Les pages sont celles du document préparatoire
            officiel.
          </p>
        </div>
        <div className="flex flex-col gap-2 print:hidden">
          <Button size="lg" asChild>
            <a href={MYMINFIN_URL} target="_blank" rel="noopener noreferrer">
              Ouvrir MyMinfin
              <ExternalLink className="ml-2 h-4 w-4" />
            </a>
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="mr-2 h-4 w-4" />
            Imprimer ou garder en PDF
          </Button>
        </div>
      </div>

      <div className="mt-6 print:hidden">
        <p aria-live="polite" className="font-semibold text-foreground">
          {done} sur {total} lignes recopiées
        </p>
        <div aria-hidden className="mt-2 h-2 overflow-hidden rounded-full bg-accent/15">
          <div
            className="h-full rounded-full bg-accent transition-[width]"
            style={{ width: `${total ? (done / total) * 100 : 0}%` }}
          />
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Les coches vous montrent où vous en êtes, même si vous revenez demain. Elles ne changent pas vos montants et
          n&apos;envoient rien.
        </p>
      </div>

      {isCouple && (
        <fieldset className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 print:hidden">
          <legend className="sr-only">La personne la plus âgée</legend>
          <p className="font-medium text-foreground">
            Qui est la personne la plus âgée ? Elle remplit la colonne de gauche.
          </p>
          <div className="flex gap-2">
            {(["you", "partner"] as const).map((person) => (
              <Button
                key={person}
                type="button"
                variant={oldest === person ? "default" : "outline"}
                aria-pressed={oldest === person}
                className="h-11"
                onClick={() => onChange({ oldest: person })}
              >
                {person === "you" ? "Vous" : "Votre partenaire"}
              </Button>
            ))}
          </div>
        </fieldset>
      )}

      {sections.map((section) => (
        <Section
          key={`${section.part}-${section.page}-${section.frame}`}
          title={`Partie ${section.part}, page ${section.page}, cadre ${section.frame} : ${section.title}`}
          link={<FormPageLink filingYear={filingYear} part={section.part} page={section.page} />}
        >
          {section.lines.map((line) => {
            const { left, right } = columnsOf(line, oldest)
            return (
              <Line
                key={line.leftCode}
                {...lineProps(lineKey(line))}
                label={line.label}
                doneLabel="Recopié"
                notes={[`Rubrique ${line.rubric}`, line.note]}
              >
                <span className={cn("grid shrink-0 gap-4", line.rightCode ? "grid-cols-[7rem_7rem]" : "grid-cols-[7rem]")}>
                  <Cell code={line.leftCode} value={left} />
                  {line.rightCode && <Cell code={line.rightCode} value={right} />}
                </span>
              </Line>
            )
          })}
        </Section>
      ))}

      {manual.length > 0 && (
        <Section title="À compléter vous-même">
          {manual.map((item) => (
            <Line key={item.id} {...lineProps(manualKey(item))} label={item.text} doneLabel="Complété">
              {item.part && item.page && <FormPageLink filingYear={filingYear} part={item.part} page={item.page} />}
            </Line>
          ))}
        </Section>
      )}

      {total > 0 && done === total && (
        <div className="mt-8 print:hidden">
          <p className="font-[family-name:var(--font-heading)] text-lg font-bold text-primary">
            Toutes les lignes sont recopiées. Relisez une dernière fois dans MyMinfin, puis envoyez votre déclaration.
          </p>
          <label className="mt-2 inline-flex min-h-11 cursor-pointer items-center gap-3 font-semibold text-foreground">
            <input
              type="checkbox"
              checked={isDeclarationSent(progress)}
              onChange={(event) => onChange({ isSent: event.target.checked })}
              className="h-5 w-5 shrink-0 accent-primary"
            />
            C&apos;est envoyé
          </label>
        </div>
      )}
    </div>
  )
}
