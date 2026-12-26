import { ExternalLink } from "lucide-react"
import { FilingGuide } from "@/components/results/filing-guide"
import { UnlockCard } from "@/components/results/unlock-card"
import { Button } from "@/components/ui/button"
import type { GuideState } from "@/lib/fiscal/belgium/report-types"
import { MYMINFIN_URL } from "@/lib/myminfin"

interface FilingTabProps {
  guide: GuideState
  taxYear: number
  unlockedYears?: number[]
  simulationId: string
}

/** The lines to copy into MyMinfin, or how many are ready */
export function FilingTab({ guide, taxYear, unlockedYears, simulationId }: FilingTabProps) {
  if (guide.status === "ready") {
    return (
      <div className="space-y-6">
        <FilingGuide guide={guide} />
        <Button asChild>
          <a href={MYMINFIN_URL} target="_blank" rel="noopener noreferrer">
            Ouvrir MyMinfin
            <ExternalLink className="ml-2 h-4 w-4" />
          </a>
        </Button>
      </div>
    )
  }
  if (guide.status === "unavailable") {
    return (
      <p className="text-foreground">
        La liste des lignes à recopier n&apos;est pas encore disponible pour la déclaration {taxYear}. Elle le sera dès
        que Magifin aura vérifié le formulaire officiel de cette année.
      </p>
    )
  }
  return (
    <div className="space-y-8">
      <section>
        <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">
          Vos {guide.lineCount} lignes sont prêtes
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Pour chacune : la page, le code et le montant à mettre dans MyMinfin.
        </p>
        <div aria-hidden className="mt-4 divide-y divide-border border-y border-border">
          {["w-56", "w-40", "w-48"].map((width) => (
            <div key={width} className="flex h-14 items-center gap-4">
              <span className={`h-3 max-w-1/2 rounded-full bg-muted ${width}`} />
              <span className="ml-auto h-3 w-16 rounded-full bg-muted" />
            </div>
          ))}
        </div>
      </section>
      <UnlockCard
        title="Ouvrez votre guide MyMinfin"
        text="La liste à suivre ligne par ligne, à imprimer ou à garder à côté de vous."
        taxYear={taxYear}
        unlockedYears={unlockedYears}
        simulationId={simulationId}
        tab="remplir"
      />
    </div>
  )
}
