"use client"

import { useEffect, useRef, type ReactNode } from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export const HELPER_HEADING = "font-[family-name:var(--font-heading)] font-bold text-balance text-foreground"

interface HelperWindowProps {
  title: string
  /** Whose amounts, for a couple */
  name: string | null
  /** Names of the steps, in order */
  steps: string[]
  stepIndex: number
  /** The total so far, next to the amounts. Below them there is only room for `summary`. */
  aside?: ReactNode
  summary?: { label: string; amount: string; note?: string }
  /** What is missing for the next step */
  warning: string | null
  nextLabel: string
  onNext: () => void
  onBack: () => void
  onClose: () => void
  children: ReactNode
}

/** A calculation in a few steps, over the whole screen. Every step has a way back. */
export function HelperWindow({
  title,
  name,
  steps,
  stepIndex,
  aside,
  summary,
  warning,
  nextLabel,
  onNext,
  onBack,
  onClose,
  children,
}: HelperWindowProps) {
  const page = useRef<HTMLDivElement>(null)
  useEffect(() => {
    page.current?.scrollTo(0, 0)
  }, [stepIndex])
  const width = cn("mx-auto", aside ? "max-w-5xl" : "max-w-3xl")

  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          aria-describedby={undefined}
          // A click in the explanation of an "i" is not a click outside
          onInteractOutside={(e) => e.preventDefault()}
          className="fixed inset-0 z-50 flex flex-col bg-background outline-none"
        >
          <header className="border-b border-border bg-card px-4 sm:px-6">
            <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3">
              <DialogPrimitive.Title className="font-[family-name:var(--font-heading)] text-lg font-bold text-foreground">
                {title}
                {name && <span className="font-medium text-muted-foreground"> · {name}</span>}
              </DialogPrimitive.Title>
              <DialogPrimitive.Close asChild>
                <Button variant="outline" size="sm" title="Vos réponses sont gardées">
                  <X className="h-4 w-4" aria-hidden />
                  Fermer
                </Button>
              </DialogPrimitive.Close>
            </div>
          </header>

          <div ref={page} className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 sm:py-8">
            <div className={cn(width, "grid items-start gap-9", aside && "lg:grid-cols-[minmax(0,1fr)_20rem]")}>
              <div className="min-w-0 space-y-6">
                <ol className="flex gap-2">
                  {steps.map((label, index) => (
                    <li
                      key={label}
                      aria-current={index === stepIndex ? "step" : undefined}
                      className={cn(
                        "flex-1 text-xs sm:text-sm",
                        index === stepIndex ? "font-semibold text-foreground" : "text-muted-foreground",
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "mb-1.5 block h-1.5 rounded-full",
                          index < stepIndex ? "bg-primary" : index === stepIndex ? "bg-primary/45" : "bg-border",
                        )}
                      />
                      {label}
                    </li>
                  ))}
                </ol>
                {children}
              </div>
              {aside && <aside className="sticky top-0 hidden lg:block">{aside}</aside>}
            </div>
          </div>

          <footer className="border-t border-border bg-card px-4 py-3 sm:px-6">
            <div className={width}>
              {warning && (
                <p role="alert" className="mb-2 text-sm font-medium text-amber-800">
                  {warning}
                </p>
              )}
              <div className="flex items-center justify-between gap-3">
                <Button type="button" variant="outline" onClick={onBack}>
                  Précédent
                </Button>
                {summary && (
                  <p className="text-center text-xs text-muted-foreground lg:hidden">
                    {summary.label}
                    <strong className="block text-base text-amount">{summary.amount}</strong>
                    {summary.note && <span className="block font-semibold text-primary">{summary.note}</span>}
                  </p>
                )}
                <Button type="button" onClick={onNext}>
                  {nextLabel}
                </Button>
              </div>
            </div>
          </footer>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
