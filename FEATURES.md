# Reclaim AI — Validated & Running Features Index (`FEATURES.md`)

> **Purpose:** Single common reference of **only validated, implemented, and running** features in this repo so any AI agent can orient itself in **one prompt without scanning the codebase**.  
> **Last verified:** `2026-12-25` | `npm test`: **9 files, 60 passed, 1 skipped** | `npm run typecheck`: **0 errors**

---

## Single-Prompt Agent Loader (Copy & Paste)

```text
Read FEATURES.md only (do not scan unrelated files). Only treat features listed as Running/Validated as live. Follow GEMINI.md rules (no secrets, synthetic data only, AI never does math, integer paise in src/engine/, preserve disclaimers & UNVERIFIED tags). Task: <your task here>
```

---

## 1. Quick Orientation

- **App:** Reclaim AI — MSMED Act delayed-payment recovery copilot for Indian micro & small suppliers.
- **Stack:** Next.js 15 (App Router, TS strict), React 19, Tailwind CSS v4, Zod 3, Vitest 2, `@google/genai`.
- **State:** Browser `localStorage` via `src/lib/store.ts` + `src/components/ReclaimProvider.tsx` (zero external DB required).
- **Commands:** `npm run dev` | `npm test` (`vitest run`) | `npm run typecheck` (`tsc --noEmit`) | `npm run build`
- **Hard Guardrails:** AI never does math (`src/engine/` is pure TS, zero DB/AI/Next imports). API routes calling Gemini run `export const runtime = 'nodejs'`. Always keep `"Not legal advice. Verify with your CA."` and `UNVERIFIED` markers.

---

## 2. Validated & Running UI Routes

| Route | File | Running Features |
| --- | --- | --- |
| `/` | `src/app/page.tsx` | Landing page, one-click **Continue as Judge & Load Sample Data**, and **Start Empty**. |
| `/dashboard` | `src/app/dashboard/page.tsx` | KPI totals (confirmed overdue principal, accrued interest, total due), 5-step demo checklist, inline Add/Delete Buyer, ranked Today's Priority List with human-readable reasons, CSV import/export, Reset Demo. |
| `/invoices/new` | `src/app/invoices/new/page.tsx` | AI PDF/image upload (Gemini), 1-click synthetic sample PDF selector, manual invoice entry, inline D2 upload notice, and **Review & Confirm Gate** (`unconfirmed` until user confirms). |
| `/buyer/[id]` | `src/app/buyer/[id]/page.tsx` | Full buyer case file: provenance chips, exact formula workings, gap alerts, full/partial payment recording (live engine recalculation), **Grounded AI Email/WhatsApp Drafter** (`mailto:` / `wa.me` unlocked only after review checkbox + `guard.passed`), printable summary (`window.print()` with disclaimer preserved), MSEFC Markdown summary export. |
| `/settings` | `src/app/settings/page.tsx` | Valuation `asOf` date, RBI bank rate (bps + live RBI feed refresh), supplier profile (`micro`/`small`, Udyam, trader flags) — hydration-safe state sync. |
| `/about` | `src/app/about/page.tsx` | Architecture boundary, privacy notice, and full list of statutory conventions marked `UNVERIFIED`. |

---

## 3. Validated & Running Server API Routes (`export const runtime = 'nodejs'`)

| Endpoint | File | Purpose & Guardrails |
| --- | --- | --- |
| `POST /api/invoices/extract` | `src/app/api/invoices/extract/route.ts` | Gemini multimodal invoice extraction (`maxDuration = 60`). Server-side PDF/PNG/JPEG/WebP **magic-byte check**, `4 MB` limit, sanitized filename, untrusted-data delimiters. Falls back cleanly to manual entry on error/429. |
| `POST /api/drafts/email` | `src/app/api/drafts/email/route.ts` | Stage-matched (`1–4`) email/WhatsApp drafter (`maxDuration = 30`). Uses `{{placeholders}}` filled by code + `src/lib/guards.ts` verification. Falls back to labelled `"Template result (AI unavailable)"`. |
| `GET /api/rates/rbi` | `src/app/api/rates/rbi/route.ts` | Cached RBI Bank Rate feed (`maxDuration = 15`), bounded HTML parser (`src/lib/rbi-rates.ts`), `60s` cooldown on `?force=1`. |
| `GET /api/sample-invoices` | `src/app/api/sample-invoices/route.ts` | Lists synthetic demo PDFs in `public/sample-invoices/` (`demo-01-rcl-001.pdf` .. `demo-12-rcl-012.pdf`). |

---

## 4. Validated Pure Engine (`src/engine/` — Zero AI/DB/Next Imports)

Barrel export: `src/engine/index.ts` (`computeBuyerCase`, `computeAllBuyerCases`, plus all module exports).

| Module | Validated Capability |
| --- | --- |
| `dates.ts` | UTC `'YYYY-MM-DD'` parsing, `addDaysUtc`, `diffDaysUtc`, `addMonthsClamped`, `todayIstIso`. |
| `clock.ts` | MSMED appointed due date (`15d` default, `min(agreed, 45d)` written agreement), fallback order (`acceptance ?? delivery ?? invoice`), `computeNextFyEnd` (31 March). |
| `interest.ts` | Sec 16 compound interest (`3×` RBI bank rate, monthly rests, `BigInt` integer paise, safe-integer overflow guard, uses actual `bankRateBps`). |
| `exposure.ts` | Sec 43B(h) / Sec 37(2)(g) tax-deduction deferral flag (worded strictly as a flag). |
| `stage.ts` | Deterministic stage classifier (`0` not due, `1` 1–15d, `2` 16–45d, `3` 46–90d, `4` 91+d or unresponsive overdue). |
| `priority.ts` | Priority scorer (`0–100`) with factor breakdown & human-readable reason (uses confirmed-invoice gaps only). |
| `gaps.ts` | Missing written agreement, delivery/acceptance proof, and unconfirmed/field gap alerts. |
| `actions.ts` | Rule-based next-action recommender (`recommendAction`). |
| `documents.ts` | Deterministic MSEFC / CA case-summary Markdown generator. |
| `csv.ts` | Formula-safe CSV export and decimal-string CSV import parsing. |
| `format.ts` | `formatInrPaise`, `formatDateDisplay`, exact string-to-paise / percent-to-bps parsers (no float currency math). |
| `constants.ts` | `BANK_RATE_BPS`, `SEC16_MULTIPLIER`, `MAX_AGREED_DAYS`, `STAGE_META`, `LEGAL_DISCLAIMER`, `UNVERIFIED_NOTES`. |

---

## 5. Validated App Libraries & Components

| Path | Responsibility |
| --- | --- |
| `src/lib/llm.ts` | `LlmClient` wrapper over `@google/genai` (timeout, structured JSON, `maxOutputTokens`, Zod error feedback on retry, capped fallback attempts). |
| `src/lib/prompts.ts` | Prompt templates for invoice extraction and email/WhatsApp drafting with untrusted-data isolation. |
| `src/lib/guards.ts` | Deterministic number/date/word grounding guard (`checkRenderedDraft`) blocking hallucinated amounts, dates, or unverified statutory rates. |
| `src/lib/templates.ts` | Honest `"Template result (AI unavailable)"` fallback drafts for stages 1–4. |
| `src/lib/schemas.ts` | Shared Zod validation schemas for API and form boundaries. |
| `src/lib/sample-seed.ts` | 8 synthetic buyers / 12 synthetic invoices (raw inputs only, computed live by `src/engine/`). |
| `src/lib/store.ts` | Browser `localStorage` adapter; sample reset filters by `provenance === 'sample'`. |
| `src/lib/rbi-rates.ts` | RBI HTML rate parser with numeric bounds check. |
| `src/components/AppShell.tsx` | Unified header/footer, navigation, D1 legal disclaimer (kept visible in print), D2 demo banner. |
| `src/components/ReclaimProvider.tsx` | Client state context wiring `store.ts` + live `computeAllBuyerCases`. |
| `src/components/ProvenanceBadge.tsx` | Provenance chips (`AI-suggested`, `Confirmed`, `Engine`, `Sample`). |
| `src/components/DocumentPreviewModal.tsx` | In-app preview modal for uploaded/sample invoice PDFs and images. |

---

## 6. Test Suites (`npm test` — 60 Passed, 1 Skipped)

| Test File | Covers |
| --- | --- |
| `tests/engine.test.ts` (18) | Clock, interest, 43B(h), stage, priority, payment recalculation, UTC checks. |
| `tests/engine-complete.test.ts` (9) | FY end, action recommender, MSEFC summary, CSV loader/exporter, exact parsing. |
| `tests/engine-properties.test.ts` (3, 1 skipped) | Seeded property invariants, TZ/DST/IST rollover (1 skipped `UNVERIFIED` CA golden stub). |
| `tests/guards.test.ts` (9) | Blocks hallucinated currency/dates/words and prompt-injection bypasses. |
| `tests/llm.test.ts` (3) | Mocked `LlmClient` retry, Zod feedback, attempt-cap behavior. |
| `tests/rbi-rates.test.ts` (4) | RBI HTML parser bounds and `?force=1` cooldown. |
| `tests/sample-seed.test.ts` (3) | Raw sample inputs only, safe dedupe by provenance. |
| `tests/upload.test.ts` (2) | PDF/PNG/JPEG/WebP magic-byte verification. |
| `tests/auth.test.ts` (10) | Unit tests for optional uncommitted Firebase Auth config (see §7). |

---

## 7. Excluded / Not Listed as Core Running (Do Not Assume Live)

- **Optional / Uncommitted WIP:** Firebase Auth (`/login`, `/api/auth/session`, `/api/auth/signout`, `src/middleware.ts`, `src/lib/auth/*`, `src/lib/firebase/*`, `src/components/Auth*`). Local demo works without Firebase env vars; `tests/auth.test.ts` passes (`10/10`) but these files are uncommitted in the working tree.
- **Not built yet (out of scope):** Supabase Postgres/Storage/RLS, Blackboard table/supersede chain, Reply Reader, Promise Reliability score, Case Strength Meter, `/proof` benchmark harness, AI `complaintWriter`, `/judges` route, multi-language drafts.
- **Known open items (`docs/AUDIT_REPORT.md`):** `npm run lint` (`eslint` not installed), `F-01` (`paidDate` not yet segmented chronologically in `interest.ts`), `F-02` (partial-day boundary convention awaiting CA confirmation), `F-05` (`bulkImportCsv` inserts as `confirmed` without review step), `F-07` (extractor prompt asks LLM for `principalPaise`).
