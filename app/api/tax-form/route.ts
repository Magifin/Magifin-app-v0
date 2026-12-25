import { NextResponse } from "next/server"
import { readTaxFormCodes } from "@/lib/fiscal/belgium/tax-form/read-codes"
import { toImportedAnswers } from "@/lib/fiscal/belgium/tax-form/to-answers"
import type { ForeignRow } from "@/lib/tax-form/extract"

const isForeignRow = (row: unknown): row is ForeignRow => {
  if (typeof row !== "object" || row === null) return false
  const { country, code, amount, isExempt } = row as Record<string, unknown>
  return (
    typeof country === "string" &&
    country.length <= 60 &&
    Number.isInteger(code) &&
    typeof amount === "number" &&
    amount >= 0 &&
    amount < 1e9 &&
    typeof isExempt === "boolean"
  )
}

/** Body: the codes and values the browser found in a tax return. Nothing is stored. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const { text, foreign } = body ?? {}
  const isValid =
    typeof text === "string" && text.length <= 20_000 && Array.isArray(foreign) && foreign.length <= 50 && foreign.every(isForeignRow)
  if (!isValid) return NextResponse.json({ error: "Ce document n'a pas pu être lu." }, { status: 400 })
  return NextResponse.json(toImportedAnswers(readTaxFormCodes(text), foreign))
}
