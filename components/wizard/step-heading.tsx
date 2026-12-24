import { MagiHint } from "@/components/wizard/magi-hint"

export function StepHeading({ hint, title, text }: { hint: string; title: string; text?: string }) {
  return (
    <>
      <MagiHint message={hint} />
      <h2 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-foreground sm:text-3xl">
        {title}
      </h2>
      {text && <p className="mt-2 text-muted-foreground">{text}</p>}
    </>
  )
}
