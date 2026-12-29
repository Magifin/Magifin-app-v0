# Magifin: guide for developers and AI agents

Magifin estimates the Belgian personal income tax and prepares the declaration. The site is in French.
The files in `docs/` describe the first version of 2025 and are kept as history only: trust the code and this page.

## Commands

```
pnpm install
npx tsc --noEmit   # types
npx eslint .       # code quality
npx vitest run     # all tests
npx next build
```

A pull request needs green checks and the approval of the product owner, who tests the preview first.
Merging into `main` puts the site live. Never push to `main`, and never skip a test to make the checks green.

## Where things are

| What | Where |
| --- | --- |
| Answers and the order of the questions | `lib/wizard/answers.ts`, screens in `components/wizard` |
| Which questions share a page, main or secondary, and the first result | `lib/wizard/pages.ts`. A new question needs its `page` in `WIZARD_STEPS` |
| Answers that are not saved yet | Only the person may lose them. Ask `wizardStore.wouldLoseDraft` before a new or another simulation opens, and show `StartedDraftChoice`. A new page also shows `UnsavedSimulationBanner` |
| The cards to choose from (other income, expenses) | `lib/wizard/topics.ts` and `components/wizard/topic-page.tsx`. A new amount needs a card, a test checks it |
| The "i" explanations next to a question | `lib/wizard/explanations.ts`, shown by `components/wizard/info-tip.tsx`. A limit comes from the rules, never typed in the text. A new advantage needs its `conditions` in `opportunities.ts` |
| From the answers to the calculation | `lib/fiscal/belgium/household/from-wizard.ts` |
| Tax calculation | `lib/fiscal/belgium/household` |
| Rules of each declaration year | The rules database (`rules-database.ts`), with a copy in `lib/fiscal/belgium/data` for when it cannot be reached |
| Reading the MyMinfin PDF and the 281 certificates | `lib/tax-form`, `lib/fiscal/belgium/tax-form` |
| Database tables and access rules | `scripts/*.sql`, in order |
| Who and which regions are covered | `lib/coverage.ts` |
| Supported and provisional years | `lib/fiscal/tax-year.ts` |
| Prices | `lib/offers.ts` |
| Company details and date of the legal texts | `lib/company.ts` |
| Frequent questions | `lib/faq.ts` |

## Rules that never change

- A tax rule comes from an official source of the right year and region, and gets a test with a result that was calculated independently.
- "Declaration 2026" is about the income of 2025. Always name the declaration year in a test.
- A result is an estimate. Never speak in the name of the tax administration.
- An amount is never doubled, lost or rounded in silence. Adding a document again replaces its amounts.
- Work that was started is kept, and offered again.
- Everybody only reaches their own rows: each new table gets access rules, tried with two accounts and a visitor.
- Certificates and declarations are read on the device. Only the amounts and codes are sent.
- No real tax document, name or national number in the code, the tests or the issues.
- What Gaetan tested and approved stays as it is. Change only what was asked. A better idea for another part is proposed first, not built along.
- Long pages are split into parts with the same title style, the same space and a line between them. A question mark, "%" or "€" never starts a line: put a non-breaking space before it.

## When you change this, also change that

| Change | Also check |
| --- | --- |
| A region or a group of people is opened | `lib/coverage.ts` (home page, FAQ and questionnaire follow), the list of municipalities, the texts of `components/wizard/step-mortgage.tsx` and `topic-page.tsx` that name Wallonia |
| A new declaration year, or its official form comes out | `lib/fiscal/tax-year.ts`, the rules database and its copy, `tax-form/guide.ts`, the example on the home page (`lib/landing/example.ts`) |
| A rare situation is added to the calculation | The FAQ answers about differences with MyMinfin and about the result |
| Prices, payment or the number of free documents | `lib/offers.ts`, `lib/documents.ts`, `/offres`, `/conditions`, the FAQ |
| A new provider, or data that is kept longer or elsewhere | `/confidentialite`, `/cookies`, `/securite`, the FAQ |
| Visits are measured | Ask for consent first, then `/cookies` and `/confidentialite` |
| Insurance: another partner, or our own sale | `/mentions-legales`, `/conditions`, `/confidentialite`, the FAQ, the consent in the request |
| Any legal text | `LEGAL_UPDATED` in `lib/company.ts` |
| A name or a number on one page | Every page that shows the same name or number |
