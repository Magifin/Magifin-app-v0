"use client"

import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import type { AuthChangeEvent, User, Session } from "@supabase/supabase-js"
import { isHiddenTab, wizardStore } from "@/lib/wizard-store"
import type { Profile } from "@/lib/supabase/types"

const SIGN_OUT_ERROR_MESSAGE = "La déconnexion a échoué. Veuillez réessayer."

interface AuthContextType {
  user: User | null
  profile: Profile | null
  session: Session | null
  isLoading: boolean
  isSigningOut: boolean
  signOutError: string | null
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)

  const supabaseRef = useRef(createClient())
  const isMountedRef = useRef(false)
  const currentUserIdRef = useRef<string | null>(null)
  const signingOutRef = useRef(false)

  // Results are dropped if the provider unmounted or the signed-in user changed
  // while the request was in flight, so a stale profile never overwrites a newer one.
  const fetchProfile = useCallback(async (userId: string) => {
    const isCurrent = () => isMountedRef.current && currentUserIdRef.current === userId
    try {
      const { data, error } = await supabaseRef.current
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single()

      if (!isCurrent()) return
      setProfile(error || !data ? null : (data as Profile))
    } catch {
      if (isCurrent()) setProfile(null)
    }
  }, [])

  const refreshProfile = useCallback(async () => {
    if (user) {
      await fetchProfile(user.id)
    }
  }, [user, fetchProfile])

  const signOut = useCallback(async () => {
    if (signingOutRef.current) return
    signingOutRef.current = true
    setIsSigningOut(true)
    setSignOutError(null)

    let failed = false
    try {
      const { error } = await supabaseRef.current.auth.signOut()
      failed = !!error
    } catch {
      failed = true
    }

    if (failed) {
      signingOutRef.current = false
      if (isMountedRef.current) {
        setIsSigningOut(false)
        setSignOutError(SIGN_OUT_ERROR_MESSAGE)
      }
      return
    }

    currentUserIdRef.current = null
    wizardStore.setUser(null)
    setUser(null)
    setProfile(null)
    setSession(null)
    // Full page load so no client cache or in-memory state survives the logout.
    window.location.replace("/")
  }, [])

  useEffect(() => {
    isMountedRef.current = true
    let isInitializing = true
    const pendingTimers = new Set<ReturnType<typeof setTimeout>>()

    const applySession = (newSession: Session | null) => {
      const nextUserId = newSession?.user?.id ?? null
      currentUserIdRef.current = nextUserId
      wizardStore.setUser(nextUserId)
      setSession(newSession)
      setUser(newSession?.user ?? null)
      if (!nextUserId) setProfile(null)
      return nextUserId
    }

    const initializeAuth = async () => {
      try {
        const { data: { session: initialSession }, error } = await supabaseRef.current.auth.getSession()
        if (!isMountedRef.current) return

        if (!error) {
          const userId = applySession(initialSession)
          // Not awaited: a slow profile must not delay knowing who is signed in
          if (userId) void fetchProfile(userId)
        }
      } catch {
        // Treat a failed session lookup as signed out; the UI falls back to public state.
      } finally {
        isInitializing = false
        if (isMountedRef.current) setIsLoading(false)
      }
    }

    initializeAuth()

    // This callback must stay synchronous: awaiting Supabase calls inside it
    // holds the auth lock and can deadlock later calls such as signOut().
    const { data: { subscription } } = supabaseRef.current.auth.onAuthStateChange(
      (_event: AuthChangeEvent, newSession: Session | null) => {
        if (!isMountedRef.current || isInitializing) return

        const userId = applySession(newSession)
        if (!userId) return

        const timer = setTimeout(() => {
          pendingTimers.delete(timer)
          if (!isMountedRef.current || currentUserIdRef.current !== userId) return
          void fetchProfile(userId)
        }, 0)
        pendingTimers.add(timer)
      }
    )

    return () => {
      isMountedRef.current = false
      pendingTimers.forEach(clearTimeout)
      pendingTimers.clear()
      subscription.unsubscribe()
    }
  }, [fetchProfile])

  // A tab in the background lets go of its draft when someone signs in or out, and reads the shared one here
  useEffect(() => {
    const readDraft = () => {
      if (!isHiddenTab()) wizardStore.hydrate()
    }
    document.addEventListener("visibilitychange", readDraft)
    return () => document.removeEventListener("visibilitychange", readDraft)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        session,
        isLoading,
        isSigningOut,
        signOutError,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
