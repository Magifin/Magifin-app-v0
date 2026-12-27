import type { ReactNode } from "react"
import { MagiHint } from "@/components/wizard/magi-hint"

interface StepHeadingProps {
  hint: string
  title: string
  text?: string
  /** A way to fill in the question from a document */
  document?: ReactNode
}

export function StepHeading({ hint, title, text, document }: StepHeadingProps) {
  return (
    <>
      <MagiHint message={hint} />
      <h2 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-foreground sm:text-3xl">
        {title}
      </h2>
      {text && <p className="mt-2 text-muted-foreground">{text}</p>}
      {document}
    </>
  )
}
