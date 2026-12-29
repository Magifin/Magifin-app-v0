"use client"

import Link from "next/link"
import { ArrowRight, PenLine } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { IconCircle } from "@/components/ui/icon-circle"
import { useIsSavingDraft } from "@/components/dashboard/draft-saver"
import { useStartedDraft } from "@/lib/use-started-draft"
import { cn } from "@/lib/utils"
import { useWizard } from "@/lib/wizard-store"

interface UnsavedSimulationBannerProps {
  className?: string
  /** On a page about something else, which has its own green button */
  isSecondary?: boolean
}

/**
 * A declaration that was started and not saved. It stays on every page until the person finishes or deletes it.
 */
export function UnsavedSimulationBanner({ className, isSecondary }: UnsavedSimulationBannerProps) {
  const { resetWizard } = useWizard()
  const isSaving = useIsSavingDraft()
  const draft = useStartedDraft()
  if (!draft || isSaving) return null
  const { title, text, resumeUrl, resumeLabel, isChange } = draft

  return (
    <section
      className={cn(
        "mb-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-5 rounded-2xl border border-border bg-card p-6 shadow-sm",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 basis-80 items-center gap-4">
        <IconCircle icon={PenLine} tone="todo" />
        <div>
          <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">{title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{text}</p>
        </div>
      </div>
      <div className="flex flex-wrap-reverse gap-3">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline">Supprimer</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{isChange ? "Supprimer vos changements\u00A0?" : "Supprimer vos réponses\u00A0?"}</AlertDialogTitle>
              <AlertDialogDescription>
                {isChange
                  ? "Votre simulation sauvegardée reste comme elle était."
                  : "Cette simulation n'est pas sauvegardée. Vous devrez recommencer."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Garder</AlertDialogCancel>
              <AlertDialogAction onClick={resetWizard}>Supprimer</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <Button variant={isSecondary ? "outline" : "default"} asChild>
          <Link href={resumeUrl}>
            {resumeLabel}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </Button>
      </div>
    </section>
  )
}
