"use client"

import type { ReactNode } from "react"
import { DashboardMobileNav } from "@/components/dashboard/mobile-nav"
import { DashboardSidebar } from "@/components/dashboard/sidebar"
import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"

/**
 * The menu of the personal space around pages that visitors can open too. The page keeps its place
 * when the menu appears, so nothing that was typed is lost.
 */
export function PersonalFrame({ children }: { children: ReactNode }) {
  const isSignedIn = !!useAuth().user
  return (
    <div className={cn("min-h-screen bg-background", isSignedIn && "flex")}>
      {isSignedIn && <DashboardSidebar />}
      <div className="min-w-0 flex-1">
        {isSignedIn && <DashboardMobileNav />}
        {children}
      </div>
    </div>
  )
}
