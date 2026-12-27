"use client"

import { Suspense, useEffect, useRef, useState, useCallback } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
  FileText,
  Calendar,
  Trash2,
  ArrowRight,
  AlertCircle,
  Copy,
  Edit3,
  MoreHorizontal,
  Plus,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/lib/auth-context"
import { getDefaultTaxYear } from "@/lib/supabase/types"
import { setListYear, setMenuYears } from "@/lib/open-simulation"
import { buildResumeUrl, buildSimulationsUrl } from "@/lib/resume-url"
import { loadCurrentSimulation } from "@/lib/use-current-simulation"
import { cn } from "@/lib/utils"
import { UnsavedSimulationBanner } from "@/components/unsaved-simulation-banner"
import { BackLink } from "@/components/dashboard/back-link"
import { DashboardHeader } from "@/components/dashboard/header"
import {
  DeleteSimulationDialog,
  RenameSimulationDialog,
} from "@/components/dashboard/simulation-dialogs"
import { RequestError, requestJson } from "@/lib/request-json"

interface SimulationListItem {
  id: string
  tax_year: number
  name: string
  description: string | null
  created_at: string
  updated_at: string
  tax_result: {
    taxableIncome: number
    estimatedTax: number
    effectiveTaxRate: number
    refundOrBalance?: number
  }
}

function SimulationList() {
  const router = useRouter()
  const { user, isLoading: authLoading } = useAuth()

  const [simulations, setSimulations] = useState<SimulationListItem[]>([])
  const [availableYears, setAvailableYears] = useState<number[]>([])
  const [defaultYear, setDefaultYear] = useState<number | null>(null)
  // The menu on the left and the buttons above the list both choose the year with the address
  const selectedYear = Number(useSearchParams().get("annee")) || defaultYear
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [yearsFailed, setYearsFailed] = useState(false)
  const [total, setTotal] = useState(0)
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const fetchYears = useCallback(async () => {
    setYearsFailed(false)
    try {
      const [{ years }, current] = await Promise.all([
        requestJson<{ years: number[] }>("/api/simulations/years"),
        loadCurrentSimulation().catch(() => null),
      ])
      setAvailableYears(years)
      setMenuYears(years)
      setDefaultYear((year) => year ?? current?.simulation?.tax_year ?? years[0] ?? getDefaultTaxYear())
    } catch {
      setYearsFailed(true)
      setDefaultYear((year) => year ?? getDefaultTaxYear())
    }
  }, [])

  // Only the answer to the last request is shown, also when an older one arrives later
  const lastRequest = useRef(0)
  const fetchSimulations = useCallback(
    async (offset = 0) => {
      if (!selectedYear) return
      const request = ++lastRequest.current
      const isCurrent = () => request === lastRequest.current

      setIsLoading(true)
      setError(null)
      if (offset === 0) setSimulations([])
      try {
        const page = await requestJson<{ simulations: SimulationListItem[]; total: number }>(
          `/api/simulations/list?tax_year=${selectedYear}&offset=${offset}`,
        )
        if (!isCurrent()) return
        // One saved from another tab moves the rest down, so a row can arrive twice
        setSimulations((prev) => [
          ...prev,
          ...page.simulations.filter((s) => !prev.some((known) => known.id === s.id)),
        ])
        setTotal(page.total)
      } catch (e) {
        if (!isCurrent()) return
        if (e instanceof RequestError && e.status === 401) {
          router.push("/auth/login?redirect=/dashboard/simulations")
          return
        }
        setError((e as Error).message)
      } finally {
        if (isCurrent()) setIsLoading(false)
      }
    },
    [selectedYear, router],
  )

  const handleDeleted = (id: string) => {
    setSimulations((prev) => prev.filter((s) => s.id !== id))
    setTotal((prev) => prev - 1)
    requestJson<{ years: number[] }>("/api/simulations/years")
      .then(({ years }) => {
        setAvailableYears(years)
        setMenuYears(years)
      })
      .catch(() => {}) // The year of the deleted simulation then stays in the list until a reload
  }

  const duplicateSimulation = async (id: string) => {
    setError(null)
    try {
      await requestJson("/api/simulations/duplicate", "POST", { simulationId: id })
      await fetchSimulations()
    } catch (e) {
      setError(`La simulation n'a pas pu être dupliquée. ${(e as Error).message}`)
    }
  }

  // Initialize years and auth check
  useEffect(() => {
    if (!authLoading && user) {
      fetchYears()
    }
  }, [authLoading, user, fetchYears])

  useEffect(() => {
    setListYear(selectedYear)
    return () => setListYear(null)
  }, [selectedYear])

  // Fetch simulations when year is selected - use minimal dependencies
  useEffect(() => {
    if (selectedYear !== null && user) {
      fetchSimulations()
    }
  }, [selectedYear, user, fetchSimulations])

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/auth/login?redirect=/dashboard/simulations")
    }
  }, [authLoading, user, router])

  // Show auth spinner while checking auth
  if (authLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  // If not authenticated, show redirect message while redirect processes
  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent mb-4" />
        <p className="text-muted-foreground">Redirection en cours...</p>
      </div>
    )
  }

  const formatDate = (dateStr: string) => {
    return new Intl.DateTimeFormat("fr-BE", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(dateStr))
  }

  const formatMoney = (amount: number) => {
    return new Intl.NumberFormat("fr-BE", {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 0,
    }).format(amount)
  }

  // Generate year tabs (available years + default year if not present)
  const yearTabs = [...new Set([...availableYears, getDefaultTaxYear(), ...(selectedYear ? [selectedYear] : [])])].sort(
    (a, b) => b - a
  )

  return (
    <div>
      <UnsavedSimulationBanner />

      <BackLink />
      <DashboardHeader
        title="Mes simulations"
        description="Retrouvez et gérez toutes vos simulations fiscales."
      />

      {/* Year filter tabs */}
      <div className="mb-6 flex gap-2 overflow-x-auto pb-2">
        {yearTabs.map((year) => (
          <button
            key={year}
            onClick={() => router.push(buildSimulationsUrl(year))}
            className={cn(
              "flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap",
              selectedYear === year
                ? "border-primary bg-primary/5 text-primary"
                : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground"
            )}
          >
            <Calendar className="h-4 w-4" />
            {year}
          </button>
        ))}
      </div>

      {yearsFailed && (
        <div role="alert" className="mb-6 flex items-center justify-between gap-4 rounded-lg border border-destructive/20 bg-destructive/5 p-4">
          <p className="text-sm text-destructive">
            La liste des années n&apos;a pas pu être chargée. Certaines simulations peuvent manquer.
          </p>
          <Button size="sm" variant="outline" onClick={fetchYears}>
            Réessayer
          </Button>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div role="alert" className="mb-6 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-4">
          <AlertCircle className="h-5 w-5 shrink-0 text-destructive" />
          <p className="flex-1 text-sm text-destructive">{error}</p>
          <Button size="sm" variant="outline" onClick={() => fetchSimulations()}>
            Recharger
          </Button>
        </div>
      )}

      {/* Loading state */}
      {isLoading && simulations.length === 0 && (
        <div className="flex items-center justify-center py-20">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !error && simulations.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 py-16 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
            <FileText className="h-6 w-6 text-muted-foreground" />
          </div>
          <h3 className="font-[family-name:var(--font-heading)] text-lg font-semibold text-foreground">
            Aucune simulation pour {selectedYear}
          </h3>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            Créez une nouvelle simulation pour estimer vos économies fiscales.
          </p>
          <Button asChild className="mt-6">
            <Link href="/wizard?new=true">
              <Plus className="mr-2 h-4 w-4" />
              Créer une simulation
            </Link>
          </Button>
        </div>
      )}

      {/* Simulations list */}
      {simulations.length > 0 && (
        <div className="flex flex-col gap-4">
          {simulations.map((sim) => (
            <div
              key={sim.id}
              onClick={() => router.push(`/dashboard/simulations/${sim.id}`)}
              className="group cursor-pointer rounded-2xl border border-border bg-card p-5 shadow-sm transition-all hover:border-primary/30 hover:bg-card/80 hover:shadow-md"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-[family-name:var(--font-heading)] font-semibold text-card-foreground">
                        {sim.name}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Modifiée le {formatDate(sim.updated_at)}
                      </p>
                    </div>
                  </div>
                  {sim.description && (
                    <p className="mt-2 text-sm text-muted-foreground line-clamp-2">
                      {sim.description}
                    </p>
                  )}
                </div>

                {/* Tax summary */}
                <div className="flex items-center gap-6">
                  <div className="sm:text-right">
                    <p className="text-xs text-muted-foreground">Impôt estimé</p>
                    <p className="font-[family-name:var(--font-heading)] text-lg font-semibold text-foreground">
                      {formatMoney(sim.tax_result.estimatedTax)}
                    </p>
                  </div>
                  {sim.tax_result.refundOrBalance !== undefined && (
                    <div className="sm:text-right">
                      <p className="text-xs text-muted-foreground">
                        {sim.tax_result.refundOrBalance >= 0
                          ? "Remboursement"
                          : "À payer"}
                      </p>
                      <p
                        className={cn(
                          "font-[family-name:var(--font-heading)] text-lg font-semibold",
                          sim.tax_result.refundOrBalance >= 0
                            ? "text-accent"
                            : "text-destructive"
                        )}
                      >
                        {sim.tax_result.refundOrBalance >= 0
                          ? formatMoney(sim.tax_result.refundOrBalance)
                          : formatMoney(Math.abs(sim.tax_result.refundOrBalance))}
                      </p>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Link href={buildResumeUrl(undefined, sim.id)}>
                      Modifier
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation()
                      router.push(`/dashboard/simulations/${sim.id}`)
                    }}
                  >
                    Voir mes résultats
                    <ArrowRight className="ml-2 h-3.5 w-3.5" />
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MoreHorizontal className="h-4 w-4" />
                        <span className="sr-only">Plus d&apos;actions</span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation()
                          setRenaming({ id: sim.id, name: sim.name })
                        }}
                      >
                        <Edit3 className="mr-2 h-4 w-4" />
                        Renommer
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation()
                          duplicateSimulation(sim.id)
                        }}
                      >
                        <Copy className="mr-2 h-4 w-4" />
                        Dupliquer
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={(e) => {
                          e.stopPropagation()
                          setDeletingId(sim.id)
                        }}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Supprimer
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </div>
          ))}
          {total > simulations.length && (
            <div className="flex flex-col items-center gap-2 py-2">
              <p className="text-sm text-muted-foreground">
                {simulations.length} simulations sur {total}
              </p>
              <Button variant="outline" onClick={() => fetchSimulations(simulations.length)} disabled={isLoading}>
                {isLoading ? "Chargement..." : "Afficher plus"}
              </Button>
            </div>
          )}
        </div>
      )}

      <RenameSimulationDialog
        simulation={renaming}
        onClose={() => setRenaming(null)}
        onRenamed={(id, name) =>
          setSimulations((prev) => prev.map((s) => (s.id === id ? { ...s, name } : s)))
        }
      />
      <DeleteSimulationDialog
        simulationId={deletingId}
        onClose={() => setDeletingId(null)}
        onDeleted={handleDeleted}
      />
    </div>
  )
}

export default function SimulationsPage() {
  return (
    <Suspense>
      <SimulationList />
    </Suspense>
  )
}
