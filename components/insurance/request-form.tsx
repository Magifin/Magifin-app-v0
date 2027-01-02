"use client"

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import { ArrowLeft, ArrowRight, Check, CircleAlert, Lock } from "lucide-react"
import { BirthDate } from "@/components/insurance/birth-date"
import { PensionAmount } from "@/components/insurance/pension-amount"
import { Pills } from "@/components/insurance/pills"
import { RequestRecap } from "@/components/insurance/request-recap"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { PensionExample } from "@/lib/fiscal/belgium/report-types"
import { formatMoney } from "@/lib/formatMoney"
import { eraseInsuranceDraft, getDraftStep, keepInsuranceDraft, type InsuranceDraft } from "@/lib/insurance-draft"
import {
  CALL_TIMES,
  CONTACT_WAYS,
  findProblem,
  getStepLabel,
  offersOnceThenMonth,
  RHYTHMS,
  STEPS,
  WISHES,
  type InsuranceProduct,
  type InsuranceRequest,
  type RequestStep,
  type SavedInsuranceRequest,
} from "@/lib/insurance-request"
import { pensionAt } from "@/lib/pension-rule"
import { requestJson } from "@/lib/request-json"
import { INSURANCE_REQUESTS_API } from "@/lib/use-insurance-request"
import { cn } from "@/lib/utils"

const HEADINGS: Record<RequestStep, { title: string; text: string }> = {
  amount: { title: "Comment voulez-vous épargner\u00A0?", text: "Vous pourrez changer le montant chaque année." },
  wish: {
    title: "Qu'est-ce qui compte le plus pour vous\u00A0?",
    text: "Maron prépare une offre dans ce sens. Rien n'est définitif.",
  },
  birth: {
    title: "Quelle est votre date de naissance\u00A0?",
    text: "Votre âge change la durée du contrat et l'impôt à la fin.",
  },
  contact: { title: "Comment Maron peut vous joindre\u00A0?", text: "Maron vous présente son offre par téléphone ou par e-mail." },
  check: { title: "Vérifiez votre demande", text: "Voici tout ce que Maron recevra, et rien de plus." },
}

interface ChoiceProps {
  name: string
  title: string
  text: string
  isChosen: boolean
  onChoose: () => void
}

const Choice = ({ name, title, text, isChosen, onChoose }: ChoiceProps) => (
  <label
    className={cn(
      "flex cursor-pointer items-center gap-4 rounded-xl border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary",
      isChosen ? "border-primary bg-primary/5" : "border-border hover:border-primary/40",
    )}
  >
    <input type="radio" name={name} className="sr-only" checked={isChosen} onChange={onChoose} />
    <span className="min-w-0 flex-1">
      <span className="block font-semibold text-card-foreground">{title}</span>
      <span className="mt-0.5 block text-sm text-muted-foreground">{text}</span>
    </span>
    <span
      aria-hidden
      className={cn(
        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2",
        isChosen ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40",
      )}
    >
      {isChosen && <Check className="h-3.5 w-3.5" />}
    </span>
  </label>
)

interface RequestFormProps {
  product: InsuranceProduct
  year: number
  /** What pension savings bring to this household, when it has something to gain */
  example: PensionExample | null
  /** The example is the general rule: Magifin does not know the income yet */
  isGeneral: boolean
  /** Chosen on the page before, for each person */
  amount: number | null
  name: string
  /** The e-mail of the account, to start with */
  email: string
  /** Changes one answer of this request, instead of making a new one */
  saved?: { request: SavedInsuranceRequest; step: RequestStep }
  /** Started earlier and not sent */
  draft: InsuranceDraft | null
  /** The account whose answers these are */
  userId: string
  onSent: () => void
}

/** Four questions, then everything on one page before it is sent. Later, one question at a time to change an answer. */
export function RequestForm({
  product,
  year,
  example,
  isGeneral,
  amount,
  name,
  email,
  saved,
  draft,
  userId,
  onSent,
}: RequestFormProps) {
  const [firstAnswers] = useState<Omit<InsuranceRequest, "wish"> & { wish?: InsuranceRequest["wish"] }>(
    saved?.request ?? {
      product,
      year,
      people: example?.people === 2 ? 2 : 1,
      hasContract: !!example && (example.isTopUp || !!example.before),
      rhythm: "month",
      birthDate: "",
      name,
      contactBy: "phone",
      phone: "",
      email,
      callTime: "evening",
      ...draft?.answers,
      amount,
    },
  )
  const [answers, setAnswers] = useState(firstAnswers)
  const [index, setIndex] = useState(() => {
    if (saved) return STEPS.indexOf(saved.step)
    return draft ? STEPS.indexOf(getDraftStep(draft, firstAnswers.hasContract)) : 0
  })
  // Opened from the summary, which comes back right after this one question
  const [isFromSummary, setIsFromSummary] = useState(false)
  const [hasAgreed, setHasAgreed] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const isFirstView = useRef(true)

  const step = STEPS[index]
  const isLast = step === "check"
  const isChange = !!saved || isFromSummary
  const chosen = example && answers.amount !== null && pensionAt(example, answers.amount)

  useEffect(() => {
    if (isFirstView.current) {
      isFirstView.current = false
      return
    }
    window.scrollTo(0, 0)
    headingRef.current?.focus({ preventScroll: true })
  }, [index])

  // Someone who leaves finds the answers again
  const isChangeOfSaved = !!saved
  useEffect(() => {
    if (isChangeOfSaved || (index === 0 && answers === firstAnswers)) return
    const { amount, rhythm, wish, birthDate, name, contactBy, phone, email, callTime } = answers
    keepInsuranceDraft({
      ownerId: userId,
      product,
      year,
      step: isFromSummary ? "check" : STEPS[index],
      answers: { amount, rhythm, wish, birthDate, name, contactBy, phone, email, callTime },
    })
  }, [answers, firstAnswers, index, isFromSummary, isChangeOfSaved, product, year, userId])

  const change = (next: Partial<InsuranceRequest>) => {
    setAnswers((current) => ({ ...current, ...next }))
    setError(null)
  }
  const open = (next: number, fromSummary = false) => {
    setIndex(next)
    setIsFromSummary(fromSummary)
    setError(null)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const problem = findProblem(answers)
    if (problem && STEPS.indexOf(problem.step) <= index) return setError(problem.message)
    if (isFromSummary) return open(STEPS.indexOf("check"))
    if (!isLast && !saved) return open(index + 1)
    if (!saved && !hasAgreed) return setError("Cochez la case pour envoyer votre demande.")
    setIsSending(true)
    setError(null)
    try {
      if (saved) await requestJson(INSURANCE_REQUESTS_API, "PATCH", answers)
      else {
        await requestJson(INSURANCE_REQUESTS_API, "POST", { ...answers, consent: true })
        eraseInsuranceDraft()
      }
      onSent()
    } catch (e) {
      setError((e as Error).message)
      setIsSending(false)
    }
  }

  const byPhone = answers.contactBy === "phone"
  const together = answers.people === 2 ? " à deux" : ""
  const monthly =
    answers.amount !== null
      ? `Environ ${formatMoney((answers.amount * answers.people) / 12)} par mois${together}, pour une année complète.`
      : ""
  const rhythms: InsuranceRequest["rhythm"][] =
    offersOnceThenMonth(year) || answers.rhythm === "once_then_month"
      ? ["once_then_month", "month", "year"]
      : ["month", "year"]
  const yearly = `En une fois, avant le 31 décembre ${year}.`

  const questions: Record<RequestStep, ReactNode> = {
    amount: (
      <>
        {example && answers.amount !== null && (
          <div>
            <PensionAmount example={example} value={answers.amount} onChange={(amount) => change({ amount })} />
            {chosen && (
              <p aria-live="polite" className="mt-3 text-card-foreground">
                <strong className="text-accent">{formatMoney(chosen.gain)} d&apos;impôt en moins</strong> dans votre
                déclaration {example.filingYear}, si tout est versé avant le 31 décembre {year}
                {isGeneral && " et si vous payez assez d'impôt"}
              </p>
            )}
          </div>
        )}
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-sm font-semibold text-card-foreground">Quand voulez-vous verser&nbsp;?</legend>
          {rhythms.map((rhythm) => (
            <Choice
              key={rhythm}
              name="rhythm"
              title={RHYTHMS[rhythm]}
              text={
                rhythm === "once_then_month"
                  ? `Le montant choisi, viré avant le 31 décembre ${year}. Ensuite chaque mois, à partir de janvier ${year + 1}.`
                  : rhythm === "year"
                    ? yearly
                    : monthly || "Le montant est à voir avec Maron."
              }
              isChosen={answers.rhythm === rhythm}
              onChoose={() => change({ rhythm })}
            />
          ))}
        </fieldset>
      </>
    ),
    wish: (
      <fieldset className="flex flex-col gap-3">
        <legend className="sr-only">{HEADINGS.wish.title}</legend>
        {(Object.keys(WISHES) as InsuranceRequest["wish"][]).map((wish) => (
          <Choice
            key={wish}
            name="wish"
            {...WISHES[wish]}
            isChosen={answers.wish === wish}
            onChoose={() => change({ wish })}
          />
        ))}
      </fieldset>
    ),
    birth: (
      <BirthDate value={answers.birthDate} onChange={(birthDate) => change({ birthDate })} />
    ),
    contact: (
      <>
        <Pills
          legend="Comment préférez-vous être contacté(e)&nbsp;?"
          name="contactBy"
          className="sm:grid-cols-2"
          options={(Object.keys(CONTACT_WAYS) as InsuranceRequest["contactBy"][]).map((value) => ({
            value,
            label: CONTACT_WAYS[value],
          }))}
          value={answers.contactBy}
          onChange={(contactBy) => change({ contactBy })}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <div className={cn(!byPhone && "sm:col-span-2")}>
            <Label htmlFor="name">Prénom et nom</Label>
            <Input
              id="name"
              autoComplete="name"
              maxLength={120}
              className="mt-2 h-11"
              value={answers.name}
              onChange={(event) => change({ name: event.target.value })}
            />
          </div>
          {byPhone && (
          <div>
            <Label htmlFor="phone">Téléphone</Label>
            <Input
              id="phone"
              type="tel"
              autoComplete="tel"
              maxLength={25}
              className="mt-2 h-11"
              value={answers.phone}
              onChange={(event) => change({ phone: event.target.value })}
            />
          </div>
          )}
          <div className="sm:col-span-2">
            <Label htmlFor="email">Adresse e-mail</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              maxLength={320}
              className="mt-2 h-11"
              value={answers.email}
              onChange={(event) => change({ email: event.target.value })}
              aria-describedby="email-help"
            />
            <p id="email-help" className="mt-1.5 text-sm text-muted-foreground">
              Pour cette demande seulement. Vous vous connectez toujours avec le même e-mail.
            </p>
          </div>
        </div>
        {byPhone && (
        <Pills
          legend="Le meilleur moment pour vous appeler"
          name="callTime"
          className="grid-cols-1 sm:grid-cols-3"
          options={(Object.keys(CALL_TIMES) as InsuranceRequest["callTime"][]).map((value) => ({
            value,
            label: CALL_TIMES[value],
          }))}
          value={answers.callTime}
          onChange={(callTime) => change({ callTime })}
        />
        )}
      </>
    ),
    check: (
      <>
        <RequestRecap
          request={{ ...answers, wish: answers.wish ?? "advice" }}
          onEdit={(target) => open(STEPS.indexOf(target), true)}
        />
        <p className="flex gap-3 text-sm text-card-foreground">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
          Vos revenus, votre déclaration et vos documents restent dans Magifin.
        </p>
        <div className="flex items-start gap-3">
          <Checkbox
            id="consent"
            className="mt-0.5 size-5"
            checked={hasAgreed}
            onCheckedChange={(checked) => {
              setHasAgreed(checked === true)
              setError(null)
            }}
          />
          <Label htmlFor="consent" className="block leading-relaxed font-normal">
            J&apos;accepte que Magifin transmette ces informations à Assurances Maron pour recevoir une offre. Je peux
            annuler ma demande à tout moment.
          </Label>
        </div>
      </>
    ),
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)}>
      {isChange ? (
        <p className="text-sm font-semibold text-foreground">Modifier ma demande</p>
      ) : (
        <>
          <p className="text-sm font-semibold text-foreground">{getStepLabel(step)}</p>
          <div aria-hidden className="mt-2 flex gap-1.5">
            {STEPS.map((name, i) => (
              <span key={name} className={cn("h-1.5 flex-1 rounded-full", i <= index ? "bg-primary" : "bg-muted")} />
            ))}
          </div>
        </>
      )}
      <section className="mt-6 flex flex-col gap-6 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="font-[family-name:var(--font-heading)] text-2xl font-bold text-balance text-card-foreground outline-none"
          >
            {HEADINGS[step].title}
          </h1>
          <p className="mt-1 text-muted-foreground">{HEADINGS[step].text}</p>
        </div>
        {questions[step]}
        {error && (
          <p role="alert" className="flex items-center gap-2 text-sm font-medium text-amber-800">
            <CircleAlert className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />
            {error}
          </p>
        )}
        <div className="flex flex-wrap-reverse justify-between gap-3">
          {index > 0 && !isChange ? (
            <Button type="button" variant="outline" size="lg" onClick={() => open(index - 1)} disabled={isSending}>
              <ArrowLeft className="mr-1 h-4 w-4" />
              Question précédente
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" size="lg" disabled={isSending}>
            {isChange ? "Enregistrer" : isLast ? "Envoyer ma demande" : "Suivant"}
            {isChange ? <Check className="ml-1 h-4 w-4" /> : <ArrowRight className="ml-1 h-4 w-4" />}
          </Button>
        </div>
      </section>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        L&apos;offre et le conseil viennent d&apos;Assurances Maron, courtier inscrit à la FSMA (048305).
      </p>
    </form>
  )
}
