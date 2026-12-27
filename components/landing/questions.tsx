import { Fold } from "@/components/ui/fold"
import type { Question } from "@/lib/faq"
import { cn } from "@/lib/utils"

interface QuestionsProps {
  title: string
  items: Question[]
  /** One of several groups on the page: a smaller title, and no anchor */
  isPart?: boolean
}

export const Questions = ({ title, items, isPart }: QuestionsProps) => (
  <section id={isPart ? undefined : "faq"} className="scroll-mt-20">
    <h2
      className={cn(
        "font-[family-name:var(--font-heading)] font-bold tracking-tight text-foreground",
        isPart ? "text-xl" : "text-2xl sm:text-3xl",
      )}
    >
      {title}
    </h2>
    <div className={cn("divide-y divide-border border-y border-border", isPart ? "mt-4" : "mt-6")}>
      {items.map(({ question, answer }) => (
        <Fold key={question} title={question}>
          <p className="max-w-2xl pb-5 leading-relaxed text-muted-foreground">{answer}</p>
        </Fold>
      ))}
    </div>
  </section>
)
