"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, Check, ChevronRight, CircleAlert } from "lucide-react"
import { KeepCopyNote, useKeepCopy } from "@/components/documents/keep-copy"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { AmountInput } from "@/components/wizard/amount-input"
import { YearInput } from "@/components/wizard/year-input"
import { formatAmount } from "@/lib/amount"
import { getAvailableTaxYears } from "@/lib/fiscal/tax-year"
import type { UserDocuments } from "@/lib/use-documents"
import { useMunicipalityName } from "@/lib/use-municipality-name"
import { cn } from "@/lib/utils"
import { wizardStore } from "@/lib/wizard-store"
import {
  confirmImport,
  isToComplete,
  reviewLines,
  stepTitle,
  type ImportedAnswers,
  type ReviewLine,
  type StartedSimulation,
} from "@/lib/wizard/import"
import { getPages } from "@/lib/wizard/pages"

const PERSON = { you: "vous", partner: "partenaire" }

interface ReviewImportProps {
  imported: ImportedAnswers
  /** The simulation this document completes. Null to start a new one. */
  started: StartedSimulation | null
  file: File
  /** Where a copy can be kept. Missing for a visitor. */
  files?: UserDocuments
  onRestart: () => void
}

export function ReviewImport({ imported, started, file, files, onRestart }: ReviewImportProps) {
  const router = useRouter()
  const copy = useKeepCopy(files)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // An older return can prepare a newer one, never the other way around
  const years = getAvailableTaxYears().filter((year) => imported.filingYear === null || year >= imported.filingYear)
  const startedYear = years.find((year) => year === started?.answers.taxYear)
  const initialYear = years.find((year) => year === imported.filingYear) ?? startedYear ?? years[0]
  /** A saved simulation keeps its year, so another year starts a new one. A draft can still change. */
  const startedFor = (year: number) => (started?.isSaved && year !== startedYear ? null : started)
  const [taxYear, setTaxYear] = useState(initialYear)
  const [lines, setLines] = useState(() => reviewLines(imported, initialYear, startedFor(initialYear)))
  /** Questions of the family or home situation that need a new answer */
  const [changed, setChanged] = useState<string[]>([])
  const [isIncomplete, setIsIncomplete] = useState(false)
  const amountsRef = useRef<HTMLDivElement>(null)
  // One address in the document. With more, the questionnaire asks which one it is.
  const found = imported.municipalities?.length === 1 ? imported.municipalities[0] : null
  const municipality = startedFor(taxYear)?.answers.municipality ? null : found
  const municipalityName = useMunicipalityName(municipality, taxYear)
  /** Only counts once the person can read it on this page */
  const shownMunicipality = municipalityName ? municipality : null

  if (!years.length) {
    return (
      <div className="text-center">
        <p className="text-foreground">
          Magifin ne calcule pas encore la déclaration {imported.filingYear}. Choisissez un document plus ancien.
        </p>
        <Button className="mt-6" onClick={onRestart}>
          Choisir un autre document
        </Button>
      </div>
    )
  }

  const isSameYear = imported.filingYear === taxYear
  const target = startedFor(taxYear)
  const { answers: preview, openSteps } = confirmImport(imported, taxYear, lines, changed, target, shownMunicipality)
  // The situation of an earlier year does not replace the answers of this simulation
  const facts = imported.facts.filter(({ stepId }) => isSameYear || !target?.answeredSteps.includes(stepId))
  if (municipalityName) {
    const afterRegion = facts.findIndex(({ stepId }) => stepId === "region") + 1
    facts.splice(afterRegion, 0, {
      label: `Commune où vous étiez domicilié(e) le 1er janvier ${taxYear}`,
      value: municipalityName,
      stepId: "municipality",
    })
  }
  const hasPartner = lines.some((line) => "person" in line.slot && line.slot.person === "partner")
  const toCheck = imported.toCheck.filter(({ stepId }) => openSteps.includes(stepId))
  const toConfirm = lines.filter((line) => line.isToConfirm).length
  const toComplete = lines.filter(isToComplete).length
  /** Typing an amount, or accepting the one that is filled in, confirms it */
  const change = (changed: ReviewLine, current: number | undefined) =>
    setLines((all) => all.map((line) => (line === changed ? { ...line, current, isToConfirm: false } : line)))
  const leaveForLater = (left: ReviewLine) =>
    setLines((all) => all.map((line) => (line === left ? { ...line, isLater: true } : line)))
  const confirmAll = () => setLines((all) => all.map((line) => ({ ...line, isToConfirm: false })))

  /** The screens of the questionnaire that still ask something, with the first question that is open */
  const openPages = getPages(preview).flatMap((page) => {
    const open = page.stepIds.filter((id) => openSteps.includes(id))
    return open.length ? [{ ...page, stepId: open[0] }] : []
  })
  const groups = [
    { title: "Questions principales", text: "Nécessaires pour votre résultat.", pages: openPages.filter((p) => p.group === "main") },
    {
      title: "Questions secondaires",
      text: "Facultatives, mais elles peuvent réduire votre impôt.",
      pages: openPages.filter((p) => p.group === "secondary"),
    },
  ].filter(({ pages }) => pages.length > 0)

  /** Goes on to the questionnaire, at one question or at the first one that is open */
  const confirm = async (stepId?: string) => {
    if (toConfirm + toComplete > 0) {
      setIsIncomplete(true)
      const first = amountsRef.current?.querySelector("[data-unsettled]")
      first?.scrollIntoView({ behavior: "smooth", block: "center" })
      first?.querySelector("input")?.focus({ preventScroll: true })
      return
    }
    setError(null)
    setIsSaving(true)
    let copyId: string | null
    try {
      copyId = await copy.keep(file, "official", (imported.filingYear ?? taxYear) - 1)
    } catch (e) {
      setError((e as Error).message)
      setIsSaving(false)
      return
    }
    const { answers: confirmed, openSteps: open } = confirmImport(
      imported,
      taxYear,
      lines,
      changed,
      target,
      shownMunicipality,
    )
    // The copy of an earlier document no longer shows where the amounts come from
    const answers = { ...confirmed, keptDocuments: { ...confirmed.keptDocuments, taxReturn: copyId ? [copyId] : [] } }
    if (target) {
      const next = stepId ?? open[0]
      wizardStore.updateFrom(answers, next)
      router.push(next ? "/wizard" : "/results")
      return
    }
    wizardStore.startFrom(answers, stepId ?? open[0] ?? "expenses")
    router.push("/wizard")
  }

  /** Changes every year, so an earlier document does not settle it */
  const isOfYear = (line: ReviewLine) => !isSameYear && (line.previous !== undefined || line.missing !== undefined)
  const sections = [
    { title: isSameYear ? "Vos montants" : "Est-ce toujours correct ?", lines: lines.filter((l) => !isOfYear(l)) },
    { title: `Vos montants de ${taxYear - 1}`, lines: lines.filter(isOfYear) },
  ].filter((section) => section.lines.length > 0)

  return (
    <div>
      <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-foreground sm:text-3xl">
        {isSameYear ? "Est-ce correct ?" : "Qu'est-ce qui a changé ?"}
      </h1>
      <p className="mt-2 text-muted-foreground">
        {imported.filingYear
          ? `Votre document : déclaration ${imported.filingYear}, revenus de ${imported.filingYear - 1}.`
          : "Votre document n'indique pas son année."}{" "}
        {isSameYear
          ? "Corrigez ce qui n'est pas juste."
          : target
            ? "Votre simulation garde ses réponses. Confirmez ou modifiez les montants repris du document."
            : "Vérifiez votre situation, puis confirmez ou modifiez les montants repris du document."}
      </p>

      <fieldset className="mt-6">
        <legend className="text-sm font-semibold text-foreground">Quelle déclaration préparez-vous ?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {years.map((year) => (
            <label
              key={year}
              className={cn(
                "cursor-pointer rounded-lg border px-4 py-2 text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary",
                year === taxYear ? "border-primary bg-primary/5 text-foreground" : "border-border text-muted-foreground",
              )}
            >
              <input
                type="radio"
                name="taxYear"
                className="sr-only"
                checked={year === taxYear}
                onChange={() => {
                  setTaxYear(year)
                  setLines(reviewLines(imported, year, startedFor(year)))
                }}
              />
              Déclaration {year}, revenus de {year - 1}
            </label>
          ))}
        </div>
        {started && !target && (
          <p className="mt-2 text-sm font-medium text-destructive">
            Votre simulation actuelle concerne la déclaration {started.answers.taxYear}. Pour {taxYear}, Magifin commence une
            nouvelle simulation.{" "}
            {wizardStore.hasUnsavedChanges()
              ? "Les réponses que vous n'avez pas enregistrées seront perdues."
              : "L'actuelle ne change pas."}
          </p>
        )}
        {isSameYear && years.length > 1 && taxYear !== startedYear && !(started && !target) && (
          <p className="mt-2 text-sm text-muted-foreground">
            C&apos;est l&apos;année de votre document. Vous préparez une déclaration plus récente ? Choisissez-la : nous
            reprendrons votre situation et vos montants.
          </p>
        )}
      </fieldset>

      {facts.length > 0 && (
        <section className="mt-6 rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold text-foreground">Votre situation</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {isSameYear ? "Cochez ce qui n'est pas juste" : "Cochez ce qui a changé"} : nous vous poserons à nouveau la question.
          </p>
          <div className="mt-2 divide-y divide-border">
            {facts.map(({ label, value, stepId }) => (
              <div key={`${label} ${value}`} className="flex items-center justify-between gap-4 py-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="font-medium text-foreground">{value}</p>
                </div>
                <label className="flex shrink-0 cursor-pointer items-center gap-2 text-foreground">
                  <Checkbox
                    aria-label={`${label} : a changé`}
                    checked={changed.includes(stepId)}
                    onCheckedChange={(on) =>
                      setChanged((ids) => (on === true ? [...ids, stepId] : ids.filter((id) => id !== stepId)))
                    }
                  />
                  {isSameYear ? "À corriger" : "A changé"}
                </label>
              </div>
            ))}
          </div>
        </section>
      )}

      <div ref={amountsRef}>
        {sections.map((section) => (
          <section key={section.title} className="mt-6 rounded-xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold text-foreground">{section.title}</h2>
              {section.lines.filter((line) => line.isToConfirm).length > 1 && (
                <Button variant="outline" size="sm" onClick={confirmAll}>
                  Tout confirmer
                </Button>
              )}
            </div>
            {section.lines.some((line) => line.previous !== undefined) && (
              <p className="mt-1 text-sm text-muted-foreground">
                Ces montants viennent de votre document. Confirmez ceux qui sont encore justes et modifiez les autres. Videz
                ce que vous ne savez pas encore : nous vous le demanderons ensuite.
              </p>
            )}
            <div className="mt-2 divide-y divide-border">
              {section.lines.map((line) => {
                const person = "person" in line.slot ? line.slot.person : null
                const name = hasPartner && person ? `${line.label} (${PERSON[person]})` : line.label
                return (
                  <div
                    key={name}
                    data-unsettled={line.isToConfirm || isToComplete(line) || undefined}
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-3 py-3",
                      line.isToConfirm && "-mx-3 rounded-lg bg-amber-500/10 px-3",
                    )}
                  >
                    <div className="min-w-0 flex-1 basis-52">
                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-foreground">
                        {name}
                        {isToComplete(line) && (
                          <span className="inline-flex items-center gap-1.5 text-amber-800">
                            <CircleAlert className="h-4 w-4 text-amber-600" aria-hidden />À compléter
                          </span>
                        )}
                      </p>
                      {line.previous !== undefined && (
                        <p className="text-xs text-muted-foreground">
                          {imported.filingYear ? `En ${imported.filingYear - 1}` : "Dans votre document"} :{" "}
                          {formatAmount(line.previous)} {line.unit === "nombre" ? "" : line.unit}
                          {line.current !== line.previous && (
                            <button
                              type="button"
                              onClick={() => change(line, line.previous)}
                              className="ml-2 font-medium text-primary underline-offset-4 hover:underline"
                            >
                              Reprendre
                            </button>
                          )}
                        </p>
                      )}
                      {line.missing && !line.current && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {line.missing}
                          {isToComplete(line) ? (
                            <button
                              type="button"
                              onClick={() => leaveForLater(line)}
                              className="ml-2 font-medium text-primary underline-offset-4 hover:underline"
                            >
                              Je ne sais pas encore
                            </button>
                          ) : (
                            <span className="ml-2 font-medium text-foreground">Nous vous le demanderons ensuite.</span>
                          )}
                        </p>
                      )}
                      {isIncomplete && line.isToConfirm && (
                        <p className="text-xs font-medium text-destructive">À confirmer ou à modifier</p>
                      )}
                      {line.existing !== undefined && line.existing !== line.current && (
                        <p className="text-xs text-muted-foreground">
                          Dans votre simulation : {formatAmount(line.existing)} {line.unit === "nombre" ? "" : line.unit}
                          <button
                            type="button"
                            onClick={() => change(line, line.existing)}
                            className="ml-2 font-medium text-primary underline-offset-4 hover:underline"
                          >
                            Garder
                          </button>
                        </p>
                      )}
                    </div>
                    {line.unit === "année" ? (
                      <div className="flex items-center gap-2">
                        <YearInput
                          value={line.current ?? null}
                          onChange={(year) => change(line, year ?? undefined)}
                          isMissing={isToComplete(line)}
                          aria-label={name}
                        />
                        <span className="w-9" />
                      </div>
                    ) : (
                      <AmountInput
                        value={line.current}
                        onChange={(value) => change(line, value)}
                        unit={line.unit === "nombre" ? "" : line.unit}
                        unitClassName="w-9"
                        integer={line.unit !== "€"}
                        isMissing={isToComplete(line)}
                        aria-label={name}
                      />
                    )}
                    {line.isToConfirm ? (
                      <Button size="sm" className="w-28" aria-label={`Confirmer : ${name}`} onClick={() => change(line, line.current)}>
                        Confirmer
                      </Button>
                    ) : (
                      isOfYear(line) && (
                        <span className="flex w-28 items-center justify-center gap-1 text-sm text-accent">
                          {line.current === undefined ? (
                            <span className="text-muted-foreground">{line.missing ? "" : "Plus tard"}</span>
                          ) : (
                            <>
                              <Check className="h-4 w-4" />
                              Confirmé
                            </>
                          )}
                        </span>
                      )
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        ))}
      </div>

      {(toCheck.length > 0 || imported.notUsed.length > 0 || imported.unsure > 0) && (
        <section className="mt-6 rounded-xl border border-border bg-card p-5">
          <h2 className="flex items-center gap-2 font-semibold text-amber-800">
            <CircleAlert className="h-4 w-4 text-amber-600" aria-hidden />À vérifier
          </h2>
          <ul className="mt-2 divide-y divide-border text-sm text-foreground">
            {toCheck.map(({ message, stepId }) => (
              <li key={message} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="min-w-0 flex-1 basis-52">{message}</span>
                <Button variant="outline" size="sm" disabled={isSaving} onClick={() => confirm(stepId)}>
                  Répondre
                  <span className="sr-only"> : {stepTitle(stepId)}</span>
                </Button>
              </li>
            ))}
            {imported.notUsed.length > 0 && (
              <li className="py-3">
                Magifin ne calcule pas encore {imported.notUsed.length === 1 ? "ce montant" : "ces montants"} de votre
                déclaration : {imported.notUsed.map((value) => `${formatAmount(value)} €`).join(", ")}. Votre résultat peut
                donc être un peu différent.
              </li>
            )}
            {imported.unsure > 0 && (
              <li className="py-3">
                {imported.unsure === 1 ? "Une valeur n'a" : `${imported.unsure} valeurs n'ont`} pas pu être lue
                {imported.unsure === 1 ? "" : "s"} avec certitude. Comparez les montants ci-dessus avec votre PDF.
              </li>
            )}
          </ul>
        </section>
      )}

      <section className="mt-6 rounded-xl border border-border bg-card p-5">
        <h2 className="font-semibold text-foreground">
          {openPages.length === 0
            ? "Il ne reste aucune question"
            : openPages.length === 1
              ? "Il reste 1 page de questions"
              : `Il reste ${openPages.length} pages de questions`}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {openPages.length === 0
            ? "Vous verrez directement votre résultat."
            : "Votre document n'y répond pas, ou pas entièrement. Cliquez sur une page pour l'ouvrir."}
        </p>
        {groups.map((group) => (
          <div key={group.title} className="mt-5">
            <h3 className="text-sm font-semibold text-foreground">{group.title}</h3>
            <p className="text-xs text-muted-foreground">{group.text}</p>
            <ul className="mt-2 divide-y divide-border border-y border-border">
              {group.pages.map((page) => (
                <li key={page.id}>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => confirm(page.stepId)}
                    className="group flex w-full cursor-pointer items-center justify-between gap-4 py-3 text-left text-sm"
                  >
                    <span>
                      <span className="block font-medium text-foreground underline-offset-4 group-hover:underline">
                        {page.name}
                      </span>
                      {page.text && <span className="block text-xs text-muted-foreground">{page.text}</span>}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {isIncomplete && toComplete > 0 && (
        <p role="alert" className="mt-6 flex items-center gap-2 text-sm font-medium text-amber-800">
          <CircleAlert className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />
          {toComplete === 1 ? "Il reste 1 information" : `Il reste ${toComplete} informations`} à compléter plus haut.
        </p>
      )}
      {isIncomplete && toConfirm > 0 && (
        <p role="alert" className="mt-6 text-sm font-medium text-destructive">
          {toConfirm === 1 ? "Il reste 1 montant" : `Il reste ${toConfirm} montants`} à confirmer ou à modifier.
        </p>
      )}

      <div className="mt-6">
        <KeepCopyNote copy={copy} />
      </div>
      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={onRestart} disabled={isSaving}>
          Choisir un autre document
        </Button>
        <Button onClick={() => confirm()} disabled={isSaving}>
          {isSameYear ? "Oui, c'est correct" : "Continuer"}
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
