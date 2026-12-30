"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { AccountDropdown } from "@/components/account-dropdown"
import { INSURANCE_URL } from "@/lib/offers"
import { useMenuPlace } from "@/lib/open-simulation"
import {
  LayoutDashboard,
  Calculator,
  FileText,
  MessageCircle,
  User,
  FolderOpen,
  ShieldCheck,
} from "lucide-react"

const navItems = [
  { label: "Mon espace", href: "/dashboard", icon: LayoutDashboard },
  { label: "Simulations", href: "/dashboard/simulations", icon: FolderOpen },
  { label: "Fiscalité", href: "/dashboard/optimisation", icon: Calculator },
  { label: "Documents", href: "/dashboard/documents", icon: FileText },
  { label: "Assurances", href: INSURANCE_URL, icon: ShieldCheck },
  { label: "Assistant", href: "/dashboard/assistant", icon: MessageCircle },
  { label: "Profil", href: "/dashboard/profil", icon: User },
]

export function DashboardMobileNav() {
  const pathname = usePathname()
  const { simulation, parentPage } = useMenuPlace()
  const activeRef = useRef<HTMLAnchorElement>(null)

  // The row is wider than a phone: the page that is open must not be hidden at its end
  useEffect(() => {
    activeRef.current?.scrollIntoView({ inline: "center", block: "nearest" })
  }, [pathname])

  return (
    <div className="border-b border-border/50 lg:hidden">
      {/* Header with logo, CTA, and account menu */}
      <div className="flex items-center justify-between px-4 py-3 gap-2">
        <Link href="/dashboard" className="flex items-center gap-2 transition-opacity hover:opacity-80">
          <span className="font-[family-name:var(--font-heading)] text-lg font-bold tracking-tight text-foreground">
            Magifin
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <AccountDropdown />
        </div>
      </div>

      {/* Nav tabs */}
      <nav className="flex overflow-x-auto px-2 pb-2">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href ||
            parentPage === item.href ||
            (item.href === "/dashboard/simulations" && simulation !== null) ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href))
          return (
            <Link
              key={item.href}
              href={item.href}
              ref={isActive ? activeRef : undefined}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex shrink-0 flex-col items-center gap-1 rounded-lg px-3 py-2 text-[0.75rem] font-medium transition-colors",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
