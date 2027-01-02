import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

/** True for everyone who sees them, also a visitor who has not filled in anything yet */
const STEPS = [
  { title: "Vous choisissez un montant", text: "Magifin calcule pour vous l'impôt en moins." },
  { title: "Vous répondez à 4 questions", text: "Cela ne prend qu'une minute." },
  { title: "Maron vous contacte", text: "Vous signez chez Maron seulement si l'offre vous convient." },
  {
    title: "Votre impôt baisse",
    text: "En général, le montant versé est déjà dans votre déclaration MyMinfin. Magifin le lit pour vous.",
  },
]

/** From the choice of an amount to the lower tax. Only what is done is green, on the line and in the circles. */
export const InsuranceSteps = ({ hasRequest }: { hasRequest?: boolean }) => (
  <ol className="mt-6 xl:grid xl:grid-cols-4">
    {STEPS.map(({ title, text }, i) => {
      const isDone = hasRequest && i < 2
      const isLast = i === STEPS.length - 1
      return (
        <li key={title} className="relative flex gap-3 xl:flex-col xl:items-center xl:text-center">
          <div className="flex flex-col items-center gap-2">
            <span
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold",
                isDone ? "border-primary bg-primary text-primary-foreground" : "border-border text-card-foreground",
              )}
            >
              {isDone ? <Check className="h-4 w-4" aria-label="Fait" /> : i + 1}
            </span>
            {!isLast && (
              <span
                aria-hidden
                className={cn(
                  // On a wide screen: from the circle in the middle of this step to the one of the next step
                  "w-1 flex-1 rounded-full xl:absolute xl:top-3.5 xl:left-[calc(50%+1.5rem)] xl:h-1 xl:w-[calc(100%-3rem)]",
                  isDone ? "bg-primary" : "bg-border",
                )}
              />
            )}
          </div>
          <div className={cn("xl:px-4 xl:text-balance", !isLast && "pb-6 xl:pb-0")}>
            <p className="pt-1.5 text-sm font-semibold text-card-foreground xl:pt-0">{title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </div>
        </li>
      )
    })}
  </ol>
)
