"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Fragment, useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { useAuth } from "@/lib/auth-context"
import { useOpenSimulation } from "@/lib/open-simulation"
import { buildFolderUrl } from "@/lib/resume-url"
import {
  Home,
  LayoutDashboard,
  Calculator,
  FileText,
  MessageCircle,
  User,
  LogOut,
  FolderOpen,
} from "lucide-react"

const HOME = { label: "Accueil", href: "/", icon: Home }

const NAV_GROUPS = [
  {
    title: "Mes impôts",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "Mes simulations", href: "/dashboard/simulations", icon: FolderOpen },
      { label: "Optimisation fiscale", href: "/dashboard/optimisation", icon: Calculator },
      { label: "Documents", href: "/dashboard/documents", icon: FileText },
    ],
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
const idleClass = "font-medium text-sidebar-foreground/80 hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground"

function NavLink({ label, href, icon: Icon, isActive }: (typeof NAV_GROUPS)[number]["items"][number] & { isActive: boolean }) {
  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
        isActive ? activeClass : idleClass,
      )}
    >
      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
      {label}
    </Link>
  )
}

export function DashboardSidebar() {
  const pathname = usePathname()
  const openSimulation = useOpenSimulation()
  // One declaration is a page of its own, below the list
  const isInDeclaration = pathname.startsWith("/dashboard/simulations/")
  const { user: authUser, profile, signOut, isSigningOut, signOutError, isLoading: authLoading } = useAuth()
  const [authInitialized, setAuthInitialized] = useState(false)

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
    <aside className="sticky top-3 my-3 ml-3 hidden h-[calc(100vh-1.5rem)] w-64 shrink-0 overflow-hidden rounded-3xl bg-linear-to-b from-sidebar to-sidebar-end shadow-lg lg:flex lg:flex-col">
      {/* Logo */}
      <Link href="/" className="flex items-center gap-2.5 px-6 pt-7 pb-5 transition-opacity hover:opacity-80">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sidebar-primary">
          <span className="text-sm font-bold text-sidebar-primary-foreground">
            M
          </span>
        </div>
        <span className="font-[family-name:var(--font-heading)] text-xl font-bold tracking-tight text-sidebar-foreground">
          Magifin
        </span>
      </Link>

      {/* Navigation */}
      <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-3">
        <NavLink {...HOME} isActive={false} />
        {NAV_GROUPS.map(({ title, items }) => (
          <div key={title} className="flex flex-col gap-1">
            <p className="px-3 pb-1 text-xs font-medium text-sidebar-foreground/70">{title}</p>
            {items.map((item) => (
              <Fragment key={item.href}>
                <NavLink {...item} isActive={pathname === item.href} />
                {item.href === "/dashboard/simulations" && isInDeclaration && openSimulation && (
                  <div className="ml-5 border-l border-sidebar-foreground/25 pl-2">
                    <Link
                      href={buildFolderUrl(openSimulation.id)}
                      aria-current="page"
                      title={openSimulation.name}
                      className={cn("block truncate rounded-xl px-2.5 py-2 text-[13px]", activeClass)}
                    >
                      {openSimulation.name}
                    </Link>
                  </div>
                )}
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
