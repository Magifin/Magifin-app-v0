"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Fragment, useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { useAuth } from "@/lib/auth-context"
import { setMenuYears, useMenuPlace } from "@/lib/open-simulation"
import { requestJson } from "@/lib/request-json"
import { INSURANCE_URL } from "@/lib/offers"
import { buildFolderUrl, buildSimulationsUrl } from "@/lib/resume-url"
import {
  LayoutDashboard,
  Calculator,
  FileText,
  MessageCircle,
  User,
  LogOut,
  FolderOpen,
  ChevronDown,
  ShieldCheck,
} from "lucide-react"

const SIMULATIONS = "/dashboard/simulations"

const NAV_GROUPS = [
  {
    title: "Mes impôts",
    items: [
      { label: "Mon espace", href: "/dashboard", icon: LayoutDashboard },
      { label: "Mes simulations", href: SIMULATIONS, icon: FolderOpen },
      { label: "Optimisation fiscale", href: "/dashboard/optimisation", icon: Calculator },
      { label: "Documents", href: "/dashboard/documents", icon: FileText },
    ],
  },
  {
    title: "Mes assurances",
    items: [{ label: "Assurances", href: INSURANCE_URL, icon: ShieldCheck }],
  },
  {
    title: "Aide et compte",
    items: [
      { label: "Assistant IA", href: "/dashboard/assistant", icon: MessageCircle },
      { label: "Profil", href: "/dashboard/profil", icon: User },
    ],
  },
]

const activeClass = "bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-sm"
const idleClass = "font-medium text-sidebar-foreground/90 hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground"

type NavLinkProps = (typeof NAV_GROUPS)[number]["items"][number] & {
  isActive: boolean
  /** Only for an item with a list below it */
  isOpen?: boolean
}

function NavLink({ label, href, icon: Icon, isActive, isOpen }: NavLinkProps) {
  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "flex w-fit items-center gap-3 rounded-xl py-2.5 pr-4 pl-3 text-sm transition-colors",
        isActive ? activeClass : idleClass,
      )}
    >
      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
      {label}
      {isOpen !== undefined && (
        <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", !isOpen && "-rotate-90")} aria-hidden />
      )}
    </Link>
  )
}

/** The years below "Mes simulations", with the simulation that is open below its year */
function SimulationYears({ place: { listYear, simulation, years } }: { place: ReturnType<typeof useMenuPlace> }) {
  const openYear = simulation?.taxYear ?? listYear
  const shownYears = [...new Set([...years, ...(openYear ? [openYear] : [])])].sort((a, b) => b - a)
  const openLink = simulation && (
    <Link
      href={simulation.id ? buildFolderUrl(simulation.id) : "/wizard"}
      aria-current="page"
      title={simulation.name}
      className={cn("block max-w-full truncate rounded-xl px-2.5 py-2 text-xs", activeClass)}
    >
      {simulation.name}
    </Link>
  )
  return (
    <div className="ml-5 flex flex-col items-start gap-1 border-l border-sidebar-foreground/25 pl-2">
      {simulation?.taxYear === null && openLink}
      {shownYears.map((year) => {
        const isActive = !simulation && year === listYear
        return (
          <Fragment key={year}>
            <Link
              href={buildSimulationsUrl(year)}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "rounded-xl px-3 py-1.5 text-sm transition-colors",
                isActive ? activeClass : idleClass,
                year === simulation?.taxYear && "text-sidebar-foreground",
              )}
            >
              {year}
            </Link>
            {year === simulation?.taxYear && openLink}
          </Fragment>
        )
      })}
    </div>
  )
}

export function DashboardSidebar() {
  const pathname = usePathname()
  const place = useMenuPlace()
  const { listYear, simulation, parentPage } = place
  const isInSimulations = pathname === SIMULATIONS || simulation !== null
  const { user: authUser, profile, signOut, isSigningOut, signOutError, isLoading: authLoading } = useAuth()
  const [authInitialized, setAuthInitialized] = useState(false)

  // A simulation that was just saved can add a year
  const openId = simulation?.id
  const isSignedIn = !!authUser
  useEffect(() => {
    if (!isSignedIn || !isInSimulations) return
    requestJson<{ years: number[] }>("/api/simulations/years")
      .then((data) => setMenuYears(data.years))
      .catch(() => {}) // The buttons above the list stay available
  }, [isSignedIn, isInSimulations, openId])

  // Ensure auth initializes within reasonable time
  useEffect(() => {
    if (!authLoading) {
      setAuthInitialized(true)
    }
    
    const timeout = setTimeout(() => {
      if (!authInitialized) {
        setAuthInitialized(true)
      }
    }, 2000)
    
    return () => clearTimeout(timeout)
  }, [authLoading, authInitialized])

  // Use auth profile name
  const displayName = profile?.first_name || "Utilisateur"
  const displayEmail = authUser?.email || ""
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()


  return (
    <aside className="sticky top-3 my-3 ml-3 hidden h-[calc(100vh-1.5rem)] w-64 shrink-0 overflow-hidden rounded-3xl bg-sidebar-panel shadow-lg lg:flex lg:flex-col">
      {/* Logo */}
      <Link href="/dashboard" className="px-6 pt-7 pb-5 text-center transition-opacity hover:opacity-80">
        <span className="font-[family-name:var(--font-heading)] text-2xl font-bold tracking-tight text-sidebar-foreground">
          Magifin
        </span>
      </Link>

      {/* Navigation */}
      <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-3 [scrollbar-color:oklch(1_0_0/0.3)_transparent] [scrollbar-width:thin]">
        {NAV_GROUPS.map(({ title, items }) => (
          <div key={title} className="flex flex-col gap-1">
            <p className="px-3 pb-1 text-xs font-medium text-sidebar-foreground/85">{title}</p>
            {items.map((item) => (
              <Fragment key={item.href}>
                <NavLink
                  {...item}
                  // The year below it is then the place that is open
                  isActive={
                    parentPage === item.href || (pathname === item.href && (item.href !== SIMULATIONS || listYear === null))
                  }
                  isOpen={item.href === SIMULATIONS ? isInSimulations : undefined}
                />
                {item.href === SIMULATIONS && isInSimulations && <SimulationYears place={place} />}
              </Fragment>
            ))}
          </div>
        ))}
      </nav>

      {/* User section */}
      <div className="border-t border-sidebar-border p-4">
        {authLoading && !authInitialized ? (
          <div className="flex items-center justify-center py-2">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-sidebar-primary border-t-transparent" />
          </div>
        ) : authUser ? (
          <>
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sidebar-primary text-xs font-semibold text-sidebar-primary-foreground">
              {initials || "U"}
            </div>
            <div className="flex-1 truncate">
              <p className="text-sm font-medium text-sidebar-foreground">
                {displayName}
              </p>
              {displayEmail && (
                <p className="truncate text-xs text-sidebar-foreground/70">
                  {displayEmail}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={signOut}
              disabled={isSigningOut}
              aria-busy={isSigningOut}
              className="text-sidebar-foreground/60 transition-colors hover:text-sidebar-foreground disabled:cursor-not-allowed disabled:opacity-50"
              aria-label="Se déconnecter"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          {signOutError && (
            <p role="alert" className="mt-2 text-xs text-destructive">
              {signOutError}
            </p>
          )}
          </>
        ) : (
          <div className="flex flex-col gap-2">
            <Link
              href="/auth/login"
              className="flex items-center justify-center gap-2 rounded-lg bg-sidebar-accent px-3 py-2 text-sm font-medium text-sidebar-accent-foreground transition-colors hover:bg-sidebar-accent/80"
            >
              Se connecter
            </Link>
            <Link
              href="/auth/sign-up"
              className="flex items-center justify-center gap-2 rounded-lg border border-sidebar-border px-3 py-2 text-sm font-medium text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent/50"
            >
              Créer un compte
            </Link>
          </div>
        )}
      </div>
    </aside>
  )
}
