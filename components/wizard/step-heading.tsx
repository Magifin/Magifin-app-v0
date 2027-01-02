"use client"

import { createContext, useContext, type ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import { InfoTip } from "@/components/wizard/info-tip"

const SectionContext = createContext(false)

/** True for a question that shares its page with others: smaller, with one title above all of them */
export const useIsSection = () => useContext(SectionContext)

/** One question of several on the same page */
export function QuestionSection({ children }: { children: ReactNode }) {
  return <SectionContext.Provider value={true}>{children}</SectionContext.Provider>
}

export function PageTitle({ title, text }: { title: string; text?: string }) {
  return (
    <>
      <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-balance text-foreground sm:text-3xl">
        {title}
      </h1>
      {text && <p className="mt-2 text-muted-foreground">{text}</p>}
    </>
  )
}

interface StepHeadingProps {
  hint: string
  hintPoints?: string[]
  /** What the hint answers */
  hintTitle?: string
  title: string
  text?: string
  /** A way to fill in the question from a document */
  document?: ReactNode
}

export function StepHeading({
  hint,
  hintPoints,
  hintTitle = "Pourquoi cette question\u00A0?",
  title,
  text,
  document,
}: StepHeadingProps) {
  if (useIsSection()) {
    return (
      <>
        <div className="flex items-start justify-between gap-2">
          <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-balance text-card-foreground">
            {title}
          </h2>
          <InfoTip term={hintTitle} text={hint} points={hintPoints} />
        </div>
        {text && <p className="mt-1 text-sm text-muted-foreground">{text}</p>}
        {document}
      </>
    )
  }
  return (
    <>
      <PageTitle title={title} text={text} />
      <details className="group mt-2">
        <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-foreground focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
          {hintTitle}
          <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <p className="pb-2 text-sm leading-relaxed text-muted-foreground">{hint}</p>
        {hintPoints && (
          <ul className="list-disc space-y-1.5 pb-2 pl-4 text-sm text-muted-foreground">
            {hintPoints.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        )}
      </details>
      {document}
    </>
  )
}
