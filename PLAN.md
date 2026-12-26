# LARPATHON — Reclaim AI (6-Hour MVP Sprint Plan)

> **Event:** LARPATHON | **Tuesday, December 22, 2026 | 11:45 AM – 6:00 PM IST** (Online — Discord + Devpost)  
> **Rule Reminder:** Public GitHub repository MUST be **created after 12:00 PM IST on December 22, 2026**.  
> **Do NOT run `git init` or create/push the public repo before 12:00 PM IST.**

---

## 1. The Soul of Reclaim AI (What We Are Saving)

**One-liner:** *Get paid what you are owed, with proof.*

Micro and small suppliers in India lose cash flow to late-paying buyers because they don't know their statutory rights (MSMED Act due-date clock, Sec 16 compound interest at `3×` RBI bank rate = `18.75%` p.a., Sec 43B(h) / Sec 37(2)(g) tax-deduction deferral flag), lack time to chase, and have scattered records.

**Core Architectural Soul (Never Cut):**
1. **AI reads & drafts — AI NEVER does the math.**
2. **Pure deterministic TypeScript engine** calculates dates, interest (`BigInt` integer paise), tax exposure flag, stage (`0–4`), and priority ranking (`0–100`) with full formula working shown.
3. **Human-in-the-loop Confirm Gate:** Extracted invoice fields are saved as `unconfirmed` and NEVER enter the engine until the user reviews and confirms them.
4. **Grounded Email Drafting (No Auto-Send):** AI drafts stage-appropriate follow-up emails using `{{placeholders}}` filled by code. A deterministic **number/date checker** blocks any hallucinated amount/date. User ticks a review checkbox to open `mailto:` (or `wa.me`).
5. **Honest Fallbacks & Disclaimers:** If Gemini is unavailable/rate-limited, fall back cleanly to manual entry / `"Template result (AI unavailable)"`. Always show `"Not legal advice. Verify with your CA."` and `UNVERIFIED` tags on statutory assumptions awaiting CA sign-off.
6. **Instant Judge Experience:** Zero-signup **"Continue as Judge"** + one-click **"Load Sample Data"** (raw inputs only — computed live by the real engine!) + **"Reset / End Demo"**.

---

## 2. Scope Cut — Keep vs Cut vs Scale-Up

| Area | LARPATHON 6h MVP (**KEEP**) | Cut for Now (**SCALE-UP LATER**) |
|---|---|---|
| **Judge Entry** | One-click **"Continue as Judge (no sign-up)"**, compact 5-step checklist, **Load Sample Data** (4–6 synthetic delayed buyers, raw inputs only), **Reset / End Demo**, `/judges` quick-entry card | Full 8-slide modal tour, Glossary `?` popovers on every term, anonymous Firebase cleanup cron script |
| **Core Engine** | Pure TS `engine/` (whole paise, `BigInt`, UTC dates): appointed due date (`15d` / `min(agreed, 45d)`), days overdue, Sec 16 interest (`6.25%` RBI bank rate, `3× = 18.75%` p.a.), 43B(h)/37(2)(g) flag, stage `0–4`, priority score `0–100`, gap alerts, payment recalculation | Multi-period RBI bank rate history, full CA-verified golden suite (20 cases), `fast-check` property tests |
| **AI Invoice Extraction** | Upload synthetic PDF/image (or pick built-in sample invoice) → Gemini multimodal extraction → strict Zod schema → `unconfirmed` review screen → edit & confirm (unreadable fields become `null` + gap) | Private Supabase Storage bucket + signed-URL pipeline, multi-page image splitting |
| **AI Email Drafting** | Stage-matched email (Gentle / Firm / Final / Pre-MSEFC Notice) using `{{placeholders}}` filled by code + **Number/Date Checker Guard** + review checkbox → `mailto:` (+ bonus `wa.me` toggle) | Hindi/Marathi drafts, full tone customization, email sending integration |
| **Buyer Case File** | One page per buyer: provenance chips (`AI-suggested`, `Confirmed`, `Engine`, `Sample`), exact formula workings, gap alerts, **Record full/partial payment** (instant live recalculation) | Immutable Postgres blackboard trigger + full supersede chain viewer, visual timeline |
| **Data & Auth** | **Decision gate before Phase 2** (recommended: zero-friction local demo store + serverless Next.js BFF for AI routes — zero auth setup delay in 6h) | Firebase Auth + custom `{ role: 'authenticated' }` claims + Supabase Third-Party Auth + RLS on 10 tables |
| **Extras** | Basic printable buyer case summary (`window.print()`) as a lightweight bonus if time remains | `/proof` benchmark runner (`engine_only` vs `engine_blackboard`), Reply Reader + Promise Reliability score, full MSEFC cited Complaint Writer, WhatsApp chat import, settlement calculator, Tally import, CA multi-client dashboard |

> **Stretch Goal (ONLY if Phase 4 finishes before 4:15 PM IST):** Add a lightweight **Reply Reader** (paste a buyer reply → Gemini extracts promise/dispute/excuse + verbatim quote → confirm gate) — *do not touch this until the core 4 phases + deploy are working!*

---

## 3. 6-Hour Sprint Timeline (Tuesday, Dec 22, 2026)

| Time (IST) | Phase | Objective | Deliverable / Gate |
|---|---|---|---|
| **11:45 AM – 12:05 PM** | **Phase 0: Setup** | Confirm stack choice (Option A vs B below), create public GitHub repo **after 12:00 PM IST**, scaffold Next.js (App Router, TS strict, Tailwind, Zod, Vitest). | Blank repo live on GitHub (created >12:00 PM IST), `npm run build` + `npm test` green, `.env.local` gitignored. |
| **12:05 PM – 12:55 PM** | **Phase 1: Pure Engine** | Implement `src/engine/` (`types`, `constants`, `dates`, `clock`, `interest`, `exposure`, `stage`, `priority`, `gaps`) + unit tests. Zero AI/DB/Next imports. | `npm test` passes (dates, month-end clamp, leap year, 15d vs 45d cap, Sec 16 `BigInt` paise, 43B(h), stage `0–4`, priority tie-breaks, payment recalculation). |
| **12:55 PM – 1:55 PM** | **Phase 2: Core UI + Judge Mode** | Build shell, `/judges` + landing entry, **Continue as Judge**, **Load/Reset/End Sample Data** (raw inputs computed live by `engine/`), `/dashboard` (ranked today's list + KPIs + `"Why"` reason), `/buyer/[id]` (case file, formulas, gaps, **Record Payment**). | Judge clicks 1 button → lands on dashboard with 5 synthetic delayed buyers → opens buyer → reads formula → records part-payment → numbers recalculate live. |
| **1:55 PM – 2:55 PM** | **Phase 3: AI Invoice Extraction + Review Gate** | Build `src/lib/llm.ts` (Gemini wrapper, timeout, Zod validation, 1 retry, honest fallback), `POST /api/invoices/extract` (`runtime = 'nodejs'`), `/invoices/new` (upload PDF/PNG **or** manual **or** `"Use Sample Invoice"`), Review & Confirm panel. | Upload synthetic PDF/PNG → Gemini returns `unconfirmed` fields (unreadable = `null` + gap) → user confirms → engine updates dashboard & case file. Falls back cleanly on API error. |
| **2:55 PM – 3:55 PM** | **Phase 4: AI Email Drafter + Guard** | Build `src/lib/guards.ts` (number/date checker against confirmed case file) + `POST /api/drafts/email` (`runtime = 'nodejs'`, `{{placeholders}}` filled by code) + Draft panel on `/buyer/[id]` (Email + optional WhatsApp text, mandatory checkbox → `mailto:`/`wa.me`). | Stage-matched draft generates with real verified figures; simulated ungrounded number is **blocked** (unit test + visible guard badge); review checkbox unlocks `mailto:`. |
| **3:55 PM – 4:30 PM** | **Phase 5: Polish & Stretch / Bug Bash** | Disclaimers audit (`"Not legal advice. Verify with your CA."`, `"Synthetic data only"`), provenance chips, compact 5-step Judge checklist, mobile/desktop check. Optional: lightweight printable summary or Reply Reader stretch **only if zero P0 bugs**. | Full end-to-end judge flow runs cleanly with zero console/server errors. `g-review` / test check clean. |
| **4:30 PM – 5:00 PM** | **Phase 6: Deploy & Smoke Test** | Deploy to Vercel Hobby (`GEMINI_API_KEY` env var set server-side only). Run full flow on **live production URL** in incognito browser. | Live URL works end-to-end (judge entry, sample data, AI extract, payment update, AI email draft). |
| **5:00 PM – 5:45 PM** | **Phase 7: Video + Write-Up + Submit** | Record 60–90s demo video (YouTube/Loom/Vimeo using `SUBMISSION_KIT.md`), finish README + technical write-up, push final commit, submit on Devpost **before 6:00 PM IST**. | All 3 Devpost items submitted with 15 min buffer! |

---

## 4. Key Architecture Decision Before Phase 2

- **Option A — Recommended for 6-Hour Sprint (Fastest & Zero Auth Risk):**
  - **Next.js App Router (TypeScript) + Tailwind + Zod + Vitest + Gemini API (`@google/genai`)**
  - Server API routes (`export const runtime = 'nodejs'`) keep `GEMINI_API_KEY` strictly server-side.
  - Case file state lives in a clean `Store` adapter backed by browser `localStorage` (works immediately on Vercel Hobby, zero DB pause/RLS/JWT friction, instant 1-click Judge Mode, Reset Demo wipes cleanly).
  - *Later scale-up:* swap the `Store` adapter to Supabase Postgres + Firebase Auth + RLS (Phase 2 of full Reclaim AI) without rewriting `engine/` or UI.

- **Option B — Cloud DB Now (More Setup Risk in 6h):**
  - Same Next.js + Engine + Gemini stack, **plus** Supabase Postgres (tables + simple auth or anonymous judge UID) + Firebase Auth custom-claims setup.
  - Adds ~60–90 min of setup/debugging risk during a 6-hour sprint.

---

## 5. Pre-Sprint & Submission Compliance Checklist

- [ ] Confirm Option A vs Option B before 11:45 AM IST.
- [ ] Verify Gemini API key works and check free-tier rate limits in AI Studio (do **not** paste or commit the key).
- [ ] Confirm synthetic sample PDFs (`../sample-data/invoices/inv-sample-001.pdf` .. `006.pdf` and `inv-sample-002.png`) are ready to upload during demo.
- [ ] **Create the public GitHub repo AFTER 12:00 PM IST on Dec 22, 2026.**
- [ ] Ensure `.env.local` and any `*-firebase-adminsdk-*.json` are NEVER copied into the public repo.
- [ ] Public GitHub repo URL submitted on Devpost before 6:00 PM IST.
- [ ] 60–90s demo video (YouTube/Loom/Vimeo, public/unlisted) submitted before 6:00 PM IST.
- [ ] Short technical write-up submitted before 6:00 PM IST.
