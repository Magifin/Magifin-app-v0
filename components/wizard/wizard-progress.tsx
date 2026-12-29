"use client"

import { cn } from "@/lib/utils"
import type { WizardPage } from "@/lib/wizard/pages"

interface WizardProgressProps {
  pages: WizardPage[]
  /** Undefined on the page between the two groups */
  currentPageId?: string
  completedStepIds: string[]
  /** Every page can be opened, because there is a result already */
  isFree: boolean
  onOpen: (stepId: string) => void
}

/** The two groups of questions, with one bar for each page */
export function WizardProgress({ pages, currentPageId, completedStepIds, isFree, onOpen }: WizardProgressProps) {
  const isDone = (page: WizardPage) => page.stepIds.every((id) => completedStepIds.includes(id))
  const groups = (["main", "secondary"] as const).map((group) => ({
    group,
    pages: pages.filter((page) => page.group === group),
  }))

  return (
    <nav aria-label="Étapes du questionnaire" className="flex items-end gap-4 sm:gap-8">
      {groups.map(({ group, pages: ofGroup }) => {
        const isCurrentGroup = ofGroup.some(({ id }) => id === currentPageId)
        return (
          <div key={group} className="min-w-0" style={{ flex: `${ofGroup.length} 1 0` }}>
            <p className="text-xs sm:text-sm">
              <strong className={cn("font-semibold", isCurrentGroup ? "text-foreground" : "text-muted-foreground")}>
                {group === "main" ? "Questions principales" : "Questions secondaires"}
              </strong>
              <span className="ml-2 hidden text-muted-foreground lg:inline">
                {group === "main" ? `${ofGroup.filter(isDone).length} sur ${ofGroup.length}` : "au choix"}
              </span>
            </p>
            <ol className="mt-1 flex gap-1.5">
              {ofGroup.map((page) => {
                const isCurrent = page.id === currentPageId
                const isOpen = isFree || isCurrent || page.stepIds.some((id) => completedStepIds.includes(id))
                return (
                  <li key={page.id} className="min-w-0 flex-1">
                    <button
                      type="button"
                      aria-label={page.name}
                      aria-current={isCurrent ? "step" : undefined}
                      disabled={!isOpen}
                      onClick={() => onOpen(page.stepIds[0])}
                      className="group flex min-h-8 w-full cursor-pointer flex-col justify-center gap-2 rounded-sm text-left disabled:cursor-default"
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "block h-1.5 w-full rounded-full transition-colors",
                          isDone(page) ? "bg-primary" : isCurrent ? "bg-possible" : "bg-border",
                        )}
                      />
                      <span
                        className={cn(
                          "hidden text-[13px] leading-tight md:block",
                          isCurrent ? "font-bold text-primary" : "text-foreground",
                          isOpen ? "group-hover:underline" : "text-muted-foreground",
                        )}
                      >
                        {page.shortName ?? page.name}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>
        )
      })}
    </nav>
  )
}
