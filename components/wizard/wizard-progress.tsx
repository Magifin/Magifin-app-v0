"use client"

import { Check } from "lucide-react"
import { cn } from "@/lib/utils"
import type { WizardStep } from "@/lib/wizard-store"

interface WizardProgressProps {
  steps: WizardStep[]
  currentStepId: string
  completedStepIds: string[]
  onStepClick: (stepId: string) => void
}

export function WizardProgress({
  steps,
  currentStepId,
  completedStepIds,
  onStepClick,
}: WizardProgressProps) {
  const currentIndex = steps.findIndex((s) => s.id === currentStepId)
  const progress = ((currentIndex + 1) / steps.length) * 100

  const isStepClickable = (stepId: string): boolean => {
    // Can click completed steps or current step
    if (completedStepIds.includes(stepId)) return true
    if (stepId === currentStepId) return true
    return false
  }

  return (
    <div className="mx-auto mt-5 w-full max-w-6xl px-4 sm:px-6">
      <div className="rounded-3xl border border-border bg-card px-5 py-5 shadow-sm">
        {/* Progress bar */}
        <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Step labels - hidden on mobile, shown on desktop */}
        <div className="hidden items-start sm:flex">
          {steps.map((step, i) => {
            const isCompleted = completedStepIds.includes(step.id)
            const isCurrent = step.id === currentStepId
            const clickable = isStepClickable(step.id)

            return (
              <button
                key={step.id}
                onClick={() => clickable && onStepClick(step.id)}
                disabled={!clickable}
                className={cn(
                  "flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-md py-1 transition-colors",
                  clickable
                    ? "cursor-pointer hover:bg-muted/50"
                    : "cursor-not-allowed opacity-60"
                )}
                title={step.title}
              >
                <div
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-medium transition-colors",
                    isCurrent && "ring-2 ring-primary ring-offset-2 ring-offset-card",
                    isCompleted
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {isCompleted ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    i + 1
                  )}
                </div>
                <span
                  className={cn(
                    "text-center leading-tight text-foreground",
                    // Long questionnaires have less room for each name
                    steps.length > 13 ? "text-[11px]" : "text-xs min-[1360px]:text-[13px]",
                    isCurrent ? "font-bold text-primary" : "hidden font-medium lg:inline",
                  )}
                >
                  {step.shortTitle}
                </span>
              </button>
            )
          })}
        </div>

        {/* Mobile: current step name + count */}
        <div className="flex items-center justify-between sm:hidden">
          <span className="text-sm font-medium text-foreground">
            {steps[currentIndex]?.title || ""}
          </span>
          <span className="text-sm text-muted-foreground">
            {currentIndex + 1} / {steps.length}
          </span>
        </div>
      </div>
    </div>
  )
}
