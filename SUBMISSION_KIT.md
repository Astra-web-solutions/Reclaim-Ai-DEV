# LARPATHON Submission Kit (`SUBMISSION_KIT.md`)

Draft your final links and record your video between **5:00 PM – 5:45 PM IST** on Dec 22, 2026.

---

## 1. Required Devpost Links
- **Public GitHub Repo (created AFTER 12:00 PM IST, Dec 22, 2026):** `https://github.com/<username>/<repo>`
- **Live Demo URL (Vercel):** `https://<app>.vercel.app`
- **Demo Video (60–90s — YouTube / Loom / Vimeo):** `https://...`

---

## 2. 60–90 Second Demo Video Script (Tight & High-Impact)

- **0:00 – 0:12 | Hook & Problem:**  
  *"Indian micro and small suppliers lose working capital waiting months for overdue invoices — even though the MSMED Act entitles them to 18.75% compound interest and buyers risk losing tax deductions. Meet Reclaim AI: get paid what you are owed, with proof."*
- **0:12 – 0:25 | Instant Judge Entry + Real Engine:**  
  Click **"Continue as Judge (no sign-up)"** → **"Load Sample Data"** → show ranked dashboard (`Stage 1–4`, total overdue, interest, 43B(h) flag). Mention: *"Every number is computed live by a pure TypeScript engine in whole paise — zero pre-calculated results, AI never does the math."*
- **0:25 – 0:48 | AI Invoice Extraction + Confirm Gate:**  
  Go to **Add Invoice** → upload synthetic PDF (`inv-sample-001.pdf` or click **"Use Sample Invoice"**) → show Gemini extracting fields as **unconfirmed** with quotes (and unreadable fields flagged as gaps) → click **Confirm** → dashboard updates instantly.
- **0:48 – 1:05 | Case File + Live Payment Recalculation:**  
  Open top buyer case file → show exact formula workings (`6.25%` RBI bank rate, `3× = 18.75%` p.a., `UNVERIFIED — needs CA confirmation` badge) → click **Record Part-Payment** → watch interest, balance, and priority score recalculate immediately.
- **1:05 – 1:25 | AI Email Draft + Hallucination Guard + Close:**  
  Click **Generate Follow-Up Email** → show stage-matched draft filled via verified `{{placeholders}}` and green **Number/Date Guard Passed** badge → tick review checkbox → show `mailto:` unlock (*"Nothing sends automatically"*). Close on disclaimer + URL: *"Built solo/team in 6 hours for LARPATHON."*

---

## 3. Short Technical Write-Up (Paste & Polish on Devpost)

### What We Built
**Reclaim AI** is a delayed-payment recovery copilot for Indian micro and small suppliers. Instead of letting an LLM guess legal interest numbers or auto-send risky messages, Reclaim separates **AI perception/drafting** from **deterministic calculation** and enforces a human **confirm gate** at every step:
- **Judge Demo Mode:** Zero-signup instant entry loads synthetic raw invoice facts (never pre-computed results) so judges can experience the full flow immediately.
- **AI Invoice Extraction:** Upload a synthetic PDF or image → Gemini extracts structured fields (`buyerName`, `invoiceDate`, `deliveryDate`, `principalPaise`, `hasWrittenAgreement`, `agreedCreditDays`, `unreadableFields`) validated with Zod and held as `unconfirmed` until human review.
- **Pure Deterministic Engine (`src/engine/`):** Computes appointed due dates (`15d` default / `min(agreed, 45d)` with written agreement), MSMED Sec 16 compound interest (`BigInt` whole-paise arithmetic at `3×` RBI bank rate `6.25%` = `18.75%` p.a.), Sec 43B(h) / Sec 37(2)(g) tax-deduction deferral flag, escalation stage (`0–4`), gap alerts, and priority score (`0–100`) with full formula working shown.
- **Grounded AI Email Drafting (No Auto-Send):** Generates stage-matched follow-up emails using `{{placeholders}}` filled deterministically from confirmed case-file figures. A deterministic number/date checker verifies every rendered token and blocks hallucinated figures. Reviewing unlocks `mailto:` (nothing sends automatically).

### AI Models, APIs & Stack
- **Frontend / Full-Stack:** Next.js (App Router, TypeScript strict), Tailwind CSS, Zod, Vitest, deployed on Vercel (Node.js runtime).
- **AI Model / API:** Google Gemini API (`@google/genai`, `gemini-4-hydrogen` on free tier, optional `gemini-3.5-flash-lite` fallback) for multimodal invoice extraction and stage-matched email drafting, behind a single server-side wrapper with timeouts, Zod schema retries, and labelled template/manual fallbacks.
- **Architecture Pattern:** Deterministic Core Engine + Unconfirmed Confirm Gate + Placeholder-Filled Grounding Guard.

### Honest Limits & Data Safety
- Uses **synthetic data only** (no real invoices, PANs, GSTINs, or customer PII).
- **Not legal advice.** Statutory calculation conventions (e.g., partial payment appropriation, mid-period RBI bank rate changes, rounding, and MSMED Amendment Act 2026 timelines) are flagged `UNVERIFIED — needs CA confirmation` inside the UI and code.
- **Next Scale-Up Phase:** Plug in Firebase Auth + Supabase Postgres/RLS, Reply Reader with promise reliability tracking, cited MSEFC complaint file generator, and `/proof` benchmark suite (`engine_only` vs `engine_blackboard`).
