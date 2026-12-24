"use client"

import Link from "next/link"
import { ChevronDown, FileText, LayoutDashboard, LogOut, User } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/lib/auth-context"

const LINKS = [
  { label: "Tableau de bord", href: "/dashboard", icon: LayoutDashboard },
  { label: "Mes simulations", href: "/dashboard/simulations", icon: FileText },
  { label: "Mon profil", href: "/dashboard/profil", icon: User },
]

/** The same account button on every page. Empty for a visitor. */
export function AccountDropdown() {
  const { user, profile, signOut, isSigningOut, signOutError } = useAuth()
  if (!user) return null

  const initial = (profile?.first_name || user.email || "U").charAt(0).toUpperCase()

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        className="flex h-10 shrink-0 items-center gap-2 rounded-full border border-border bg-background pl-1 pr-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        aria-label="Mon compte"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground">
          {initial}
        </span>
        <span className="hidden sm:inline">Mon compte</span>
        <ChevronDown className="h-4 w-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="truncate">{user.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {LINKS.map(({ label, href, icon: Icon }) => (
          <DropdownMenuItem key={href} className="py-2.5" asChild>
            <Link href={href}>
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="py-2.5"
          disabled={isSigningOut}
          onSelect={(event) => {
            // The menu stays open, so a failure is visible
            event.preventDefault()
            void signOut()
          }}
        >
          <LogOut className="h-4 w-4" />
          Se déconnecter
        </DropdownMenuItem>
        {signOutError && (
          <p role="alert" className="px-2 pb-2 text-xs text-destructive">
            {signOutError}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
