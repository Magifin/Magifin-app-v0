import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"

interface NextStepProps {
  title: string
  text: string
  action: { label: string; href: string; onClick?: () => void }
  secondary?: { label: string; href: string }
}

/** The one thing to do next: open an account for a visitor, use it for someone signed in */
export function NextStep({ title, text, action, secondary }: NextStepProps) {
  return (
    <section className="mb-6 flex flex-col gap-5 rounded-2xl bg-primary p-6 text-primary-foreground sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-balance">{title}</h2>
        <p className="mt-1 max-w-md text-sm leading-relaxed text-primary-foreground/80">{text}</p>
      </div>
      <div className="flex shrink-0 flex-col items-center gap-2">
        <Button variant="secondary" className="w-full" asChild onClick={action.onClick}>
          <Link href={action.href}>
            {action.label}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
        {secondary && (
          <Link
            href={secondary.href}
            className="text-sm text-primary-foreground/80 underline-offset-4 hover:underline"
          >
            {secondary.label}
          </Link>
        )}
      </div>
    </section>
  )
}
