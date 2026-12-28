"use client"

import { ArrowRight, PenLine } from "lucide-react"
import { Button } from "@/components/ui/button"
import { IconCircle } from "@/components/ui/icon-circle"
import { useStartedDraft } from "@/lib/use-started-draft"

interface StartedDraftChoiceProps {
  /** A saved simulation is opened, not a new one */
  isOther: boolean
  resumeLabel?: string
  /** Gets the page where the started declaration continues */
  onResume: (url: string) => void
  onReplace: () => void
}

/** Shown before anything replaces answers that are not saved yet: only the person decides to lose them */
export function StartedDraftChoice({ isOther, resumeLabel, onResume, onReplace }: StartedDraftChoiceProps) {
  const draft = useStartedDraft()
  if (!draft) return null
  const lost = draft.isChange ? "vos changements" : "vos réponses actuelles"
  return (
    <section className="w-full max-w-xl rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
      <IconCircle icon={PenLine} tone="todo" />
      <h1 className="mt-5 font-[family-name:var(--font-heading)] text-2xl font-bold text-card-foreground text-balance">
        {draft.title}
      </h1>
      <p className="mt-2 text-muted-foreground">{draft.text}</p>
      <div className="mt-7 flex flex-col gap-3">
        <Button size="lg" onClick={() => onResume(draft.resumeUrl)}>
          {resumeLabel ?? draft.resumeLabel}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Button>
        <Button size="lg" variant="outline" onClick={onReplace}>
          {isOther ? "Ouvrir l'autre simulation" : "Commencer une nouvelle déclaration"}
        </Button>
      </div>
      <p className="mt-4 text-center text-sm text-muted-foreground">
        {isOther ? "L'autre simulation" : "Une nouvelle déclaration"} remplace {lost}.
      </p>
    </section>
  )
}
