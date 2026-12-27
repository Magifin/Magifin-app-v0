"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { CheckCircle2 } from "lucide-react"
import { SpaceCard, SpaceRow } from "@/components/dashboard/space-card"
import { Button } from "@/components/ui/button"
import { getAvailableTaxYears, isProvisionalTaxYear } from "@/lib/fiscal/tax-year"
import { requestJson } from "@/lib/request-json"
import { buildFolderUrl, buildNewUrl, buildSimulationsUrl } from "@/lib/resume-url"
import type { Simulation } from "@/lib/supabase/types"

interface YearList {
  simulations: Simulation[]
  total: number
}

/** Every declaration year, with the simulations made for it */
export function MySimulations({ unlockedYears }: { unlockedYears: number[] }) {
  const [lists, setLists] = useState<Record<number, YearList>>({})
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all(
      getAvailableTaxYears().map(async (year) => {
        const list = await requestJson<YearList>(`/api/simulations/list?tax_year=${year}&limit=1`)
        return [year, list] as const
      }),
    )
      .then((loaded) => active && setLists(Object.fromEntries(loaded)))
      .catch(() => active && setFailed(true))
    return () => {
      active = false
    }
  }, [])

  return (
    <SpaceCard
      title="Mes simulations"
      footer={
        <Button variant="outline" className="w-full" asChild>
          <Link href="/dashboard/simulations">Voir toutes mes simulations</Link>
        </Button>
      }
    >
      {failed && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          Vos simulations n&apos;ont pas pu être chargées. Rechargez la page pour réessayer.
        </p>
      )}
      <ul className="flex flex-col gap-5">
        {getAvailableTaxYears().map((year) => {
          const list = lists[year]
          const latest = list?.simulations[0]
          const parts = [
            !list ? "" : !latest ? "Pas encore commencée" : `Modifiée le ${new Date(latest.updated_at).toLocaleDateString("fr-BE")}`,
            isProvisionalTaxYear(year) ? "règles encore provisoires" : "",
          ]
          return (
            <SpaceRow
              key={year}
              title={`Déclaration ${year}`}
              status={
                <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  {parts.filter(Boolean).join(", ")}
                  {unlockedYears.includes(year) && (
                    <span className="flex items-center gap-1.5 font-medium text-primary">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      Débloquée
                    </span>
                  )}
                </span>
              }
            >
              {list && (
                <Button variant="outline" size="sm" className="min-w-28" asChild>
                  {!latest ? (
                    <Link href={buildNewUrl(year)} aria-label={`Commencer la déclaration ${year}`}>
                      Commencer
                    </Link>
                  ) : list.total === 1 ? (
                    <Link href={buildFolderUrl(latest.id)} aria-label={`Ouvrir la déclaration ${year}`}>
                      Ouvrir
                    </Link>
                  ) : (
                    <Link href={buildSimulationsUrl(year)} aria-label={`Voir les simulations ${year}`}>
                      Voir les {list.total} simulations
                    </Link>
                  )}
                </Button>
              )}
            </SpaceRow>
          )
        })}
      </ul>
    </SpaceCard>
  )
}
