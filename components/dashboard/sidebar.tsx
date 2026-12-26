"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { useAuth } from "@/lib/auth-context"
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

const navItems = [
  {
    label: "Accueil",
    href: "/",
    icon: Home,
  },
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Mes simulations",
    href: "/dashboard/simulations",
    icon: FolderOpen,
  },
  {
    label: "Optimisation fiscale",
    href: "/dashboard/optimisation",
    icon: Calculator,
  },
  {
    label: "Documents",
    href: "/dashboard/documents",
    icon: FileText,
  },
  {
    label: "Assistant IA",
    href: "/dashboard/assistant",
    icon: MessageCircle,
  },
  {
    label: "Profil",
    href: "/dashboard/profil",
    icon: User,
  },
]

export function DashboardSidebar() {
  const pathname = usePathname()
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
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-sidebar-border bg-sidebar lg:flex lg:flex-col">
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
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-3">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && item.href !== "/" && pathname.startsWith(item.href))
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                isActive
                  ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-sm"
                  : "font-medium text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
              )}
            >
              <item.icon className={cn("h-[18px] w-[18px] shrink-0", isActive && "text-accent")} aria-hidden />
              {item.label}
            </Link>
          )
        })}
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
