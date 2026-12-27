import Link from "next/link"
import { ArrowRight, PenLine } from "lucide-react"
import { Button } from "@/components/ui/button"
import { IconCircle } from "@/components/ui/icon-circle"
import { eraseInsuranceDraft, type InsuranceDraft } from "@/lib/insurance-draft"
import { buildRequestUrl, getStepLabel, PRODUCT_NAMES } from "@/lib/insurance-request"

/** A request that was started and not sent: continue where it stopped, or erase it */
export const DraftNotice = ({ draft }: { draft: InsuranceDraft }) => (
  <section className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5 rounded-2xl border border-border bg-card p-6 shadow-sm">
    <div className="flex min-w-0 flex-1 basis-80 items-center gap-4">
      <IconCircle icon={PenLine} tone="todo" />
      <div>
        <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-card-foreground">
          Votre demande n&apos;est pas encore envoyée
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {PRODUCT_NAMES[draft.product]}. {getStepLabel(draft.step)}. Vos réponses sont gardées sur cet appareil.
        </p>
      </div>
    </div>
    <div className="flex flex-wrap-reverse gap-3">
      <Button variant="outline" onClick={eraseInsuranceDraft} aria-label="Supprimer ma demande commencée">
        Supprimer
      </Button>
      <Button asChild>
        <Link href={buildRequestUrl(draft.product)}>
          Continuer ma demande
          <ArrowRight className="h-4 w-4" />
        </Link>
      </Button>
    </div>
  </section>
)
