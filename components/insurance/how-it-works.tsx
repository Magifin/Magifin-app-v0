import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

const STEPS = [
  { title: "Vous choisissez un montant", text: "Vous voyez tout de suite l'impôt en moins." },
  { title: "Vous répondez à 4 questions", text: "Sans engagement, avec votre compte gratuit." },
  { title: "Maron vous appelle", text: "Vous signez chez Maron seulement si l'offre vous convient." },
  { title: "Votre impôt baisse", text: "Vous ajoutez l'attestation dans Magifin, l'avantage est compté." },
]

/** From the choice of an amount to the lower tax. Only a step that is done is green. */
export const InsuranceSteps = ({ hasRequest }: { hasRequest?: boolean }) => (
  <ol className="mt-5 grid gap-x-4 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
    {STEPS.map(({ title, text }, i) => {
      const isDone = hasRequest && i < 2
      return (
        <li key={title} className="flex gap-3">
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold",
              isDone ? "border-primary bg-primary text-primary-foreground" : "border-border text-card-foreground",
            )}
          >
            {isDone ? <Check className="h-4 w-4" aria-label="Fait" /> : i + 1}
          </span>
          <div>
            <p className="pt-1.5 text-sm font-semibold text-card-foreground">{title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </div>
        </li>
      )
    })}
  </ol>
)
