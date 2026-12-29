"use client"

import { useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowRight, CircleCheck, FileText, FileUp, ListChecks } from "lucide-react"
import { Button } from "@/components/ui/button"
import { handOverTaxReturn } from "@/lib/tax-form/hand-over"
import { cn } from "@/lib/utils"

interface ImportCardProps {
  /** The page that reads the document. Also explains where to find it. */
  href: string
  /** Text of a question that the document already answered, or null */
  filledText: string | null
  /** What the document does not say, under that text */
  toComplete?: ReactNode
  /** One line of text, next to the questions */
  isShort?: boolean
}

/** Offers, next to each question, to fill in the questionnaire from a tax return: chosen or dropped right here */
export function ImportCard({ href, filledText, toComplete, isShort }: ImportCardProps) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [isOver, setIsOver] = useState(false)
  const choose = (file: File | undefined) => {
    if (!file) return
    handOverTaxReturn(file)
    router.push(href)
  }
  const open = () => input.current?.click()

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setIsOver(true)
      }}
      onDragLeave={() => setIsOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setIsOver(false)
        choose(e.dataTransfer.files[0])
      }}
      className={cn(
        "rounded-2xl border transition-colors",
        isOver ? "border-primary" : isShort ? "border-transparent" : "border-border",
        isShort ? "py-2 @4xl:px-6" : filledText ? "bg-card px-4 py-3" : "bg-card p-5 shadow-sm",
      )}
    >
      {isShort ? (
        <>
          <p className="text-sm text-muted-foreground">Vous avez le PDF de MyMinfin&nbsp;?</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 text-sm">
            <button
              type="button"
              onClick={open}
              className="min-h-8 cursor-pointer font-semibold text-primary underline-offset-4 hover:underline"
            >
              Remplir avec mon PDF
            </button>
            <Link href={href} className="text-muted-foreground underline underline-offset-4 hover:text-foreground">
              Où le trouver&nbsp;?
            </Link>
          </p>
        </>
      ) : filledText ? (
        <div className="flex items-center gap-3 text-sm">
          <CircleCheck className="h-5 w-5 shrink-0 text-accent" aria-hidden />
          <div className="flex-1">
            <p className="text-foreground">{filledText}</p>
            {toComplete}
          </div>
          <button
            type="button"
            onClick={open}
            className="shrink-0 cursor-pointer font-medium text-primary underline underline-offset-4"
          >
            Remplacer le PDF
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
          <div aria-hidden className="flex items-center gap-2 text-primary">
            <span className="flex h-12 w-10 items-center justify-center rounded-md border-2 border-primary/30">
              <FileText className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent/15">
              <ListChecks className="h-5 w-5" />
            </span>
          </div>
          <div className="flex-1">
            <p className="font-semibold text-foreground">Plus rapide avec votre PDF</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Magifin lit le PDF de MyMinfin et remplit vos réponses.{" "}
              <Link href={href} className="font-medium text-primary underline underline-offset-4">
                Où le trouver&nbsp;?
              </Link>
            </p>
          </div>
          <Button onClick={open} className="shrink-0">
            <FileUp className="mr-2 h-4 w-4" aria-hidden />
            Choisir mon PDF
          </Button>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        tabIndex={-1}
        aria-label="Votre déclaration MyMinfin en PDF"
        onChange={(e) => {
          choose(e.target.files?.[0])
          e.target.value = ""
        }}
      />
    </div>
  )
}
