import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

/** Green for what is done or can be gained, orange for what is missing */
const TONES = {
  done: "bg-accent/15 text-primary",
  todo: "bg-amber-500/15 text-amber-800",
  possible: "bg-possible/20 text-primary",
}

interface IconCircleProps {
  icon: LucideIcon
  tone: keyof typeof TONES
  className?: string
}

export const IconCircle = ({ icon: Icon, tone, className }: IconCircleProps) => (
  <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", TONES[tone], className)}>
    <Icon className="h-5 w-5" aria-hidden />
  </span>
)
