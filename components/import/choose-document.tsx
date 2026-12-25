"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { FileUp, Loader2, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { requestJson } from "@/lib/request-json"
import { readTaxFormPdf } from "@/lib/tax-form/read-pdf"
import { cn } from "@/lib/utils"
import type { ImportedAnswers } from "@/lib/wizard/import"

const DOCUMENTS = [
  {
    title: "Votre déclaration préremplie de cette année",
    text: "Disponible sur MyMinfin au printemps. Vos revenus y sont déjà : c'est le plus rapide.",
  },
  {
    title: "Votre déclaration d'une année précédente",
    text: "Nous reprenons votre situation. Vous indiquez ensuite ce qui a changé et vos nouveaux montants.",
  },
]

const STEPS = [
  "Ouvrez MyMinfin et connectez-vous, par exemple avec itsme.",
  "Allez dans la partie consacrée à votre déclaration, puis choisissez l'année.",
  "Téléchargez la déclaration en PDF et déposez-la ici.",
]

export function ChooseDocument({ onRead }: { onRead: (imported: ImportedAnswers) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [isReading, setIsReading] = useState(false)
  const [isOver, setIsOver] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const read = async (file: File | undefined) => {
    if (!file || isReading) return
    setError(null)
    setIsReading(true)
    try {
      onRead(await requestJson<ImportedAnswers>("/api/tax-form", "POST", await readTaxFormPdf(file)))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ce document n'a pas pu être lu.")
    } finally {
      setIsReading(false)
    }
  }

  return (
    <div>
      <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-foreground sm:text-3xl">
        Commencez avec votre déclaration
      </h1>
      <p className="mt-2 text-muted-foreground">
        Magifin lit les montants, vous les vérifiez, puis vous répondez seulement aux questions qui restent.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {DOCUMENTS.map(({ title, text }) => (
          <div key={title} className="rounded-xl border border-border bg-card p-4">
            <p className="text-sm font-semibold text-foreground">{title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </div>
        ))}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setIsOver(true)
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setIsOver(false)
          read(e.dataTransfer.files[0])
        }}
        className={cn(
          "mt-6 flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed p-8 text-center transition-colors",
          isOver ? "border-primary bg-primary/5" : "border-border bg-card",
        )}
      >
        {isReading ? (
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        ) : (
          <FileUp className="h-8 w-8 text-primary" />
        )}
        <p className="font-medium text-foreground" aria-live="polite">
          {isReading ? "Lecture de votre document…" : "Déposez votre PDF ici"}
        </p>
        <Button onClick={() => input.current?.click()} disabled={isReading}>
          Choisir un fichier
        </Button>
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          tabIndex={-1}
          aria-label="Votre déclaration en PDF"
          onChange={(e) => {
            read(e.target.files?.[0])
            e.target.value = "" // The same file can be chosen again
          }}
        />
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        Votre PDF reste sur votre appareil. Seuls les montants et les cases cochées sont envoyés à Magifin, sans
        votre nom ni votre numéro national.
      </p>

      <div className="mt-8 rounded-xl border border-border bg-card p-5">
        <h2 className="font-semibold text-foreground">Où trouver ce document ?</h2>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          {STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <a
          href="https://www.myminfin.be"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Ouvrir MyMinfin
        </a>
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Pas de document sous la main ?{" "}
        <Link href="/wizard?new=true" className="font-medium text-primary underline-offset-4 hover:underline">
          Répondre aux questions
        </Link>
      </p>
    </div>
  )
}
