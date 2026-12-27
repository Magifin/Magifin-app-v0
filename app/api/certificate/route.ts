import { NextResponse } from "next/server"
import { getUnlockedYears, levelFor } from "@/lib/supabase/access"
import { toCertificate } from "@/lib/fiscal/belgium/tax-form/certificates"
import type { CertificateContent, CertificateRow } from "@/lib/tax-form/extract-certificate"

const error = (message: string, status: number) => NextResponse.json({ error: message }, { status })

const isCode = (value: unknown) => value === null || (Number.isInteger(value) && (value as number) >= 0 && (value as number) < 1000)

const isRow = (row: unknown): row is CertificateRow => {
  if (typeof row !== "object" || row === null) return false
  const { amount, left, right, isSure } = row as Record<string, unknown>
  return typeof amount === "number" && amount >= 0 && amount < 1e9 && isCode(left) && isCode(right) && typeof isSure === "boolean"
}

const isYear = (value: unknown) => value === null || (Number.isInteger(value) && (value as number) >= 2000 && (value as number) < 2100)

/**
 * Body: the amounts the browser found on a tax certificate, and the declaration they are for. Nothing is stored.
 * Without an unlocked declaration, the answer only says which certificate it is.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as (Partial<CertificateContent> & { filingYear?: unknown }) | null
  const isValid =
    Number.isInteger(body?.kind) &&
    Number.isInteger(body?.filingYear) &&
    isYear(body?.year) && Array.isArray(body?.rows) && body.rows.length <= 2000 && body.rows.every(isRow)
  if (!isValid) return error("Ce document n'a pas pu être lu.", 400)
  const reading = toCertificate(body as CertificateContent)
  if ("error" in reading) return error(reading.error, 422)
  const { certificate } = reading
  if (levelFor(body?.filingYear as number, await getUnlockedYears()) !== "paid") {
    const { name, year, mainId } = certificate
    return NextResponse.json({ isLocked: true, name, year, mainId })
  }
  return NextResponse.json(certificate)
}
