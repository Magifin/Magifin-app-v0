import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

const STEPS = [
  { title: "Vous choisissez un montant", text: "Magifin calcule l'impôt en moins avec vos réponses." },
  { title: "Vous répondez à 4 questions", text: "Sans engagement. Magifin connaît déjà le reste." },
  { title: "Maron vous appelle", text: "Vous signez chez Maron seulement si l'offre vous convient." },
  { title: "Votre impôt baisse", text: "Vous ajoutez l'attestation dans Magifin, l'avantage est compté." },
]

/** From the choice of an amount to the lower tax. After a request, the first steps are done. */
export const InsuranceSteps = ({ hasRequest }: { hasRequest?: boolean }) => (
  <ol className="mt-5 grid gap-x-4 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
    {STEPS.map(({ title, text }, i) => {
      const isDone = hasRequest && i < 2
      return (
        <li key={title} className={cn("border-t-4 pt-3", hasRequest && !isDone ? "border-border" : "border-primary")}>
          <p className="text-sm font-semibold text-card-foreground">
            {isDone ? <Check className="mr-1 inline h-4 w-4 text-primary" aria-label="Fait" /> : `${i + 1}. `}
            {title}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{text}</p>
        </li>
      )
    })}
  </ol>
)
