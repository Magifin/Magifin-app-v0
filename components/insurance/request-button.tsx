import type { ComponentProps } from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { buildRequestUrl, type InsuranceProduct } from "@/lib/insurance-request"
import { withRedirect } from "@/lib/safe-redirect"
import { track } from "@/lib/track"

interface RequestButtonProps {
  product: InsuranceProduct
  /** Already chosen on this page, for each person */
  amount?: number
  /** A visitor first creates an account, and then gets to the questions */
  isVisitor?: boolean
  isMain?: boolean
  /** Shorter, where the partner is already named */
  label?: string
  size?: ComponentProps<typeof Button>["size"]
}

/** Opens the questions for an offer of the insurance partner */
export function RequestButton({
  product,
  amount,
  isVisitor,
  isMain,
  label = "Demander une offre à Maron",
  size,
}: RequestButtonProps) {
  const url = buildRequestUrl(product, amount)
  return (
    <Button
      variant={isMain ? "default" : "outline"}
      size={size}
      asChild
      onClick={() => track("click_insurance_cta", { source: product })}
    >
      <Link href={isVisitor ? withRedirect("/auth/sign-up", url) : url}>
        {label}
        {size !== "sm" && <ArrowRight className="ml-1 h-4 w-4" />}
      </Link>
    </Button>
  )
}
