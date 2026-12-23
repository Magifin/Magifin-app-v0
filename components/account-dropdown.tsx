"use client"

import { useState, useRef, useEffect } from "react"
import Link from "next/link"
import { LogOut, User, FileText, Settings, LayoutDashboard } from "lucide-react"
import { useAuth } from "@/lib/auth-context"

export function AccountDropdown() {
  const { user, signOut, isSigningOut, signOutError } = useAuth()
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside)
      return () => document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [isOpen])

  if (!user) return null

  // Extract first letter of email for avatar
  const initial = user.email?.charAt(0).toUpperCase() ?? "U"

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-80"
        aria-label="Ouvrir le menu compte"
        title={user.email ?? "Compte"}
      >
        {initial}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-56 rounded-lg border border-border bg-background shadow-lg z-50">
          <div className="border-b border-border px-4 py-3 overflow-hidden">
            <p className="text-sm font-medium text-foreground truncate">{user.email}</p>
          </div>

          <nav className="py-1">
            <Link
              href="/dashboard"
              className="flex items-center gap-3 px-4 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              onClick={() => setIsOpen(false)}
            >
              <LayoutDashboard className="h-4 w-4" />
              Tableau de bord
            </Link>

            <Link
              href="/dashboard/profil"
              className="flex items-center gap-3 px-4 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              onClick={() => setIsOpen(false)}
            >
              <User className="h-4 w-4" />
              Mon profil
            </Link>

            <Link
              href="/dashboard/simulations"
              className="flex items-center gap-3 px-4 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              onClick={() => setIsOpen(false)}
            >
              <FileText className="h-4 w-4" />
              Mes simulations
            </Link>

            <Link
              href="/dashboard/profil"
              className="flex items-center gap-3 px-4 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              onClick={() => setIsOpen(false)}
            >
              <Settings className="h-4 w-4" />
              Paramètres
            </Link>

            <div className="border-t border-border py-1">
              <button
                type="button"
                onClick={signOut}
                disabled={isSigningOut}
                aria-busy={isSigningOut}
                className="flex w-full items-center gap-3 px-4 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" />
                Se déconnecter
              </button>
              {signOutError && (
                <p role="alert" className="px-4 pb-2 text-xs text-destructive">
                  {signOutError}
                </p>
              )}
            </div>
          </nav>
        </div>
      )}
    </div>
  )
}
