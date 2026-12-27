"use client"

import { useEffect, useState } from "react"
import type { SavedInsuranceRequest } from "@/lib/insurance-request"
import { requestJson } from "@/lib/request-json"

export const INSURANCE_REQUESTS_API = "/api/insurance-requests"

/** The open request for an offer. The pages also work without it, so a failure counts as no request. */
export function useInsuranceRequest() {
  const [request, setRequest] = useState<SavedInsuranceRequest | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let isActive = true
    requestJson<{ request: SavedInsuranceRequest | null }>(INSURANCE_REQUESTS_API)
      .then((data) => {
        if (isActive) setRequest(data.request)
      })
      .catch(() => {})
      .finally(() => {
        if (isActive) setLoading(false)
      })
    return () => {
      isActive = false
    }
  }, [])

  return { request, loading, setRequest }
}
