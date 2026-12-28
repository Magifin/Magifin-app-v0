import { ClipboardList, FileCheck, Search } from "lucide-react"
import { IconCircle } from "@/components/ui/icon-circle"

const STEPS = [
  {
    icon: ClipboardList,
    title: "Ajoutez votre PDF ou répondez",
    text: "Avec votre déclaration MyMinfin, Magifin reprend les montants : il ne reste que quelques questions. Sans PDF, vous répondez à toutes les questions, à votre rythme.",
  },
  {
    icon: Search,
    title: "Voyez votre résultat",
    text: "Le montant à récupérer ou à payer, et le nombre d'avantages à vérifier. Avec un compte gratuit, vous voyez lesquels.",
  },
  {
    icon: FileCheck,
    title: "Complétez votre déclaration",
    text: "Magifin vous montre chaque ligne à recopier dans MyMinfin. C'est la seule étape payante.",
  },
]

export const HowItWorks = () => (
  <section id="how-it-works" className="scroll-mt-20 border-t border-border/50 px-6 py-20">
    <div className="mx-auto max-w-6xl">
      <h2 className="text-center font-[family-name:var(--font-heading)] text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
        Comment ça marche
      </h2>
      <ol className="mt-10 grid gap-10 md:grid-cols-3">
        {STEPS.map(({ icon, title, text }, index) => (
          <li key={title} className="flex flex-col items-center text-center">
            <IconCircle icon={icon} tone="done" className="h-14 w-14" />
            <h3 className="mt-5 text-lg font-semibold text-foreground">
              {index + 1}. {title}
            </h3>
            <p className="mt-2 max-w-sm leading-relaxed text-muted-foreground text-balance">{text}</p>
          </li>
        ))}
      </ol>
    </div>
  </section>
)
