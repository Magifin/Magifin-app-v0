"use client"

import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AccountDropdown } from "@/components/account-dropdown"

interface DashboardHeaderProps {
  title: string
  description?: string
  /** Additional actions to render below the title */
  actions?: React.ReactNode
  /** The page has a more important button than "Nouvelle simulation" */
  hasMainButton?: boolean
}

export function DashboardHeader({
  title,
  description,
  actions,
  hasMainButton,
}: DashboardHeaderProps) {
  return (
    <div className="mb-8">
      {/* Top row with title and top-right actions */}
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="break-words font-[family-name:var(--font-heading)] text-2xl font-bold text-foreground sm:text-3xl">
            {title}
          </h1>
          {description && (
            <p className="mt-1 text-muted-foreground">{description}</p>
          )}
        </div>
        {/* Top-right actions: Nouvelle simulation + Avatar */}
        <div className="flex items-center gap-3 sm:shrink-0">
          <Button variant={hasMainButton ? "outline" : "default"} asChild className="w-full sm:w-auto">
            <Link href="/wizard?new=true">
              <Plus className="mr-2 h-4 w-4" />
              Nouvelle simulation
            </Link>
          </Button>
          {/* On smaller screens the bar at the top of the page has it */}
          <div className="hidden lg:block">
            <AccountDropdown />
          </div>
        </div>
      </div>

      {/* Additional actions row (below title) */}
      {actions && (
        <div className="flex flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  )
}

