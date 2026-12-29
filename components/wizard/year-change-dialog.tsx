"use client"

import { FilePlus2, ListChecks, type LucideIcon } from "lucide-react"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

interface YearChangeDialogProps {
  /** The declaration that is open now */
  from: number
  to: number
  /** The year of the amounts that were filled in */
  incomeYear: number
  /** The open declaration is in the account, and stays there */
  isSaved: boolean
  onKeep: () => void
  onEmpty: () => void
  onCancel: () => void
}

/** Amounts of one year never count for another one without the person knowing it */
export function YearChangeDialog({ from, to, incomeYear, isSaved, onKeep, onEmpty, onCancel }: YearChangeDialogProps) {
  const choices: { icon: LucideIcon; title: string; text: string; onChoose: () => void }[] = [
    {
      icon: ListChecks,
      title: "Garder mes réponses et les vérifier",
      text: `Magifin vous les montre page par page. Vous corrigez ce qui a changé en ${to - 1}.`,
      onChoose: onKeep,
    },
    {
      icon: FilePlus2,
      title: "Repartir de zéro",
      text: isSaved
        ? "Magifin garde seulement votre commune."
        : `Vos réponses de ${incomeYear} sont effacées. Magifin garde seulement votre commune.`,
      onChoose: onEmpty,
    },
  ]
  return (
    <AlertDialog open onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Vos montants sont ceux de {incomeYear}</AlertDialogTitle>
          <AlertDialogDescription>
            La déclaration {to} demande ceux de {to - 1}. Que voulez-vous faire&nbsp;?
            {isSaved && ` Votre déclaration ${from} reste dans votre espace.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-3">
          {choices.map(({ icon: Icon, title, text, onChoose }) => (
            <button
              key={title}
              type="button"
              onClick={onChoose}
              className="flex cursor-pointer items-center gap-4 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Icon className="h-6 w-6 shrink-0 text-primary" aria-hidden />
              <span>
                <span className="block font-semibold text-foreground">{title}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{text}</span>
              </span>
            </button>
          ))}
        </div>
        <AlertDialogCancel className="border-0 bg-transparent shadow-none">
          Rester sur la déclaration {from}
        </AlertDialogCancel>
      </AlertDialogContent>
    </AlertDialog>
  )
}
