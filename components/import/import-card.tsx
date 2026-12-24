import Link from "next/link"
import { ArrowRight, FileUp } from "lucide-react"

/** Offers to start from a tax return instead of an empty questionnaire */
export function ImportCard() {
  return (
    <Link
      href="/import"
      className="mb-8 flex items-center gap-4 rounded-xl border border-accent/40 bg-accent/5 p-5 transition-colors hover:border-accent"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
        <FileUp className="h-5 w-5" />
      </div>
      <div className="flex-1">
        <p className="font-semibold text-foreground">Gagnez du temps avec votre déclaration</p>
        <p className="text-sm text-muted-foreground">
          Déposez le PDF de MyMinfin, de cette année ou d&apos;une année précédente. Nous remplissons ce que nous
          pouvons, vous vérifiez.
        </p>
      </div>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  )
}
