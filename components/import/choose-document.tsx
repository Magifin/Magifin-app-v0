"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ExternalLink, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PdfDropzone } from "@/components/documents/pdf-dropzone"
import { MYMINFIN_URL } from "@/lib/myminfin"
import { requestJson } from "@/lib/request-json"
import { readTaxFormPdf } from "@/lib/tax-form/read-pdf"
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
  {
    title: "Connectez-vous à MyMinfin",
    text: "Le site officiel du SPF Finances. Utilisez itsme ou votre carte d'identité.",
  },
  {
    title: "Téléchargez votre déclaration en PDF",
    text: "Ouvrez la déclaration de cette année. Celles des années précédentes sont dans « Mes documents ».",
  },
  { title: "Déposez le PDF ici", text: "Magifin lit les montants et vous les montre avant de continuer." },
]

interface ChooseDocumentProps {
  onRead: (imported: ImportedAnswers, file: File) => void
  /** The copy of a visitor waits in this browser until there is an account */
  isSignedIn: boolean
  /** The document completes a simulation that already has answers */
  isStarted: boolean
  /** Already chosen on another page */
  file: File | null
}

export function ChooseDocument({ onRead, isSignedIn, isStarted, file }: ChooseDocumentProps) {
  const [isReading, setIsReading] = useState(file !== null)
  const [error, setError] = useState<string | null>(null)

  const read = async (file: File) => {
    setError(null)
    setIsReading(true)
    try {
      const { content, municipalities } = await readTaxFormPdf(file)
      const imported = await requestJson<ImportedAnswers>("/api/tax-form", "POST", content)
      onRead({ ...imported, municipalities }, file)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ce document n'a pas pu être lu.")
    } finally {
      setIsReading(false)
    }
  }

  const hasRead = useRef(false)
  useEffect(() => {
    if (!file || hasRead.current) return
    hasRead.current = true
    read(file)
  })

  return (
    <div>
      <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-foreground sm:text-3xl">
        {isStarted ? "Ajoutez votre déclaration MyMinfin" : "Commencez avec votre déclaration"}
      </h1>
      <p className="mt-2 text-muted-foreground">
        {isStarted
          ? "Téléchargez le PDF sur MyMinfin, puis déposez-le ici. Magifin reprend les montants, vous les vérifiez, et vos autres réponses sont gardées."
          : "Magifin lit les montants, vous les vérifiez, puis vous répondez seulement aux questions qui restent."}
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {DOCUMENTS.map(({ title, text }) => (
          <div key={title} className="rounded-xl border border-border bg-card p-4">
            <p className="text-sm font-semibold text-foreground">{title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </div>
        ))}
      </div>

      <ol className="mt-8 space-y-5">
        {STEPS.map(({ title, text }, index) => (
          <li key={title} className="flex gap-4">
            <span
              aria-hidden
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
            >
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium text-foreground">{title}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{text}</p>
              {index === 0 && (
                <Button variant="outline" size="sm" className="mt-3" asChild>
                  <a href={MYMINFIN_URL} target="_blank" rel="noopener noreferrer">
                    Ouvrir MyMinfin
                    <ExternalLink className="ml-2 h-4 w-4" />
                  </a>
                </Button>
              )}
            </div>
          </li>
        ))}
      </ol>

      <PdfDropzone className="mt-6" label="Votre déclaration en PDF" isReading={isReading} onFile={read} />
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        La lecture se fait sur votre appareil. Seuls les montants et les cases cochées sont envoyés à Magifin, sans
        votre nom ni votre numéro national.
        {isSignedIn
          ? " Une fois les montants confirmés, le PDF est gardé dans votre espace privé."
          : " Le PDF reste sur cet appareil. Si vous créez un compte dans les 24 heures, il rejoint votre espace privé."}
      </p>

      {!isStarted && (
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Pas de document sous la main ?{" "}
          <Link href="/wizard?new=true" className="font-medium text-primary underline-offset-4 hover:underline">
            Répondre aux questions
          </Link>
        </p>
      )}
    </div>
  )
}
