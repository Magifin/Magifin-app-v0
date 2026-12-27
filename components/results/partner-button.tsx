import type { ComponentProps } from "react"
import { ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PARTNER_URL } from "@/lib/offers"
import { track } from "@/lib/track"

interface PartnerButtonProps {
  source: string
  isMain?: boolean
  /** Shorter, where the partner is already named */
  label?: string
  size?: ComponentProps<typeof Button>["size"]
}

/** Opens the site of the insurance partner. The address holds nothing about the person. */
export function PartnerButton({ source, isMain, label = "Demander une offre à Maron", size }: PartnerButtonProps) {
  return (
    <Button variant={isMain ? "default" : "outline"} size={size} asChild onClick={() => track("click_insurance_cta", { source })}>
      <a href={PARTNER_URL} target="_blank" rel="noopener noreferrer">
        {label}
        <ExternalLink className="ml-2 h-3.5 w-3.5" />
      </a>
    </Button>
  )
}
