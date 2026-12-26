import Link from "next/link"
import { ArrowRight, FileUp } from "lucide-react"

interface ImportCardProps {
  href?: string
  /** The simulation already has answers, so the document completes it */
  isStarted?: boolean
}

/** Offers to fill in the questionnaire from a tax return */
export function ImportCard({ href = "/import", isStarted = false }: ImportCardProps) {
  return (
    <Link
      href={href}
      className="mb-8 flex items-center gap-4 rounded-xl border border-accent/40 bg-accent/5 p-5 transition-colors hover:border-accent"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
        <FileUp className="h-5 w-5" />
      </div>
      <div className="flex-1">
        <p className="font-semibold text-foreground">
          {isStarted ? "Ajouter ou remplacer votre déclaration" : "Gagnez du temps avec votre déclaration"}
        </p>
        <p className="text-sm text-muted-foreground">
          {isStarted
            ? "Déposez le PDF de MyMinfin. Vous vérifiez les montants avant qu'ils remplacent vos réponses. Le reste est gardé."
            : "Déposez le PDF de MyMinfin, de cette année ou d'une année précédente. Nous remplissons ce que nous pouvons, vous vérifiez."}
        </p>
      </div>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  )
}

/** The same way in, small enough to stand above every question */
export function ImportLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="mb-8 flex min-h-12 items-center gap-3 rounded-xl border border-accent/40 bg-accent/5 px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-accent"
    >
      <FileUp className="h-4 w-4 shrink-0 text-accent" />
      <span className="flex-1">Ajouter ou remplacer votre déclaration MyMinfin (PDF)</span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  )
}
