import { Fold } from "@/components/ui/fold"

export interface Question {
  question: string
  answer: string
}

interface QuestionsProps {
  title: string
  items: Question[]
}

export const Questions = ({ title, items }: QuestionsProps) => (
  <section id="faq" className="scroll-mt-20">
    <h2 className="font-[family-name:var(--font-heading)] text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
      {title}
    </h2>
    <div className="mt-6 divide-y divide-border border-y border-border">
      {items.map(({ question, answer }) => (
        <Fold key={question} title={question}>
          <p className="max-w-2xl pb-5 leading-relaxed text-muted-foreground">{answer}</p>
        </Fold>
      ))}
    </div>
  </section>
)
