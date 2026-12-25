import { NextResponse } from "next/server"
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

/** Body: the amounts the browser found on a tax certificate. Nothing is stored. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Partial<CertificateContent> | null
  const isValid =
    Number.isInteger(body?.kind) && isYear(body?.year) && Array.isArray(body?.rows) && body.rows.length <= 2000 && body.rows.every(isRow)
  if (!isValid) return error("Ce document n'a pas pu être lu.", 400)
  const reading = toCertificate(body as CertificateContent)
  return "error" in reading ? error(reading.error, 422) : NextResponse.json(reading.certificate)
}
