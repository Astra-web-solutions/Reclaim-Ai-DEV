# LARPATHON MVP — Lean Technical Spec (`SCOPE.md`)

Single source of truth for building the 6-hour Reclaim AI MVP. Inherited legal caveats come from `../docs/ASSUMPTIONS.md`.

---

## 1. Non-Negotiable Rules

1. **AI never does math.** All dates, days overdue, interest, tax exposure flags, stages, priorities, and gap flags come strictly from pure `src/engine/`.
2. **Whole paise integer math only.** Use `bigint` inside interest calculations; validate numeric API boundaries with Zod `z.coerce.number().int().safe()`. Dates are UTC `'YYYY-MM-DD'` strings only.
3. **Confirm Gate.** AI-extracted invoice fields start with `status: 'unconfirmed'` and never affect totals, dashboard ranking, or emails until explicitly confirmed by the user.
4. **Grounded Email Guard.** AI email writer emits `{{placeholders}}` only for amounts/dates (filled deterministically by code). `guards.ts` checks every rendered number & date against confirmed case-file facts and **blocks** ungrounded output.
5. **No auto-send.** Review checkbox unlocks `mailto:` (and optional `wa.me`) only.
6. **Honest Fallbacks.** On LLM timeout/429/error/invalid schema (after 1 retry), fall back to manual entry (extraction) or labelled `"Template result (AI unavailable)"` (email draft).
7. **Synthetic data only.** Display banner: `"Synthetic data only during this demo — uploaded invoices are sent to Gemini for extraction."`
8. **Legal caution.** Always display `"Not legal advice. Verify with your CA."` Items marked `UNVERIFIED, needs CA confirmation` (e.g., partial payment appropriation, mid-period RBI bank rate changes, `agreedCreditDays > 45` cap, rounding rule, MSMED Amendment Act 2026 dispute timelines) must never be presented as settled legal facts.
9. **Server-side secrets only.** API routes calling Gemini MUST declare `export const runtime = 'nodejs'`. Never expose API keys via `NEXT_PUBLIC_`.

---

## 2. Target Folder Structure (Clean & Minimal)

```text
larpathon/
  src/
    engine/               # 100% pure TS — zero DB, AI, or Next.js imports
      types.ts            # Paise, Bps, IsoDate, Calc<T>, Buyer, Invoice, Payment, Draft
      constants.ts        # BANK_RATE_BPS = 625, MAX_AGREED_DAYS = 45, weights, UNVERIFIED notes
      dates.ts            # parseIso, addDaysUtc, diffDaysUtc, addMonthsClamped
      clock.ts            # computeClock (15d default / min(agreed, 45d), fallback order)
      interest.ts         # computeSec16Interest (3x bank rate, monthly rests, BigInt)
      exposure.ts         # check43Bh (Sec 43B(h) / Sec 37(2)(g) flag)
      stage.ts            # classifyStage (0..4, unresponsive -> 4 if overdue >= 1)
      priority.ts         # scoreBuyer (0..100 + factors[] + human-readable reason)
      gaps.ts             # detectGaps (missing written agreement, delivery/acceptance, etc.)
      format.ts           # formatInrPaise, formatDateDisplay
      index.ts            # computeBuyerCase(buyer, invoices, payments, profile, asOf)
    lib/
      schemas.ts          # Shared Zod schemas (extraction, manual invoice, payment, draft)
      llm.ts              # Gemini wrapper (timeout, structured JSON, 1 retry, usage cap)
      prompts.ts          # Versioned prompt strings for extractor & email drafter
      guards.ts           # Number & date grounding checker for rendered drafts
      templates.ts        # Labelled "Template result (AI unavailable)" fallbacks
      sample-seed.ts      # 5 synthetic delayed buyers (RAW INPUTS ONLY — relative dates!)
      store.ts            # Storage adapter (localStorage for 6h MVP; swappable for Supabase later)
    app/
      page.tsx            # Clean entry / Judge landing ("Continue as Judge" + "Load Sample Data")
      dashboard/page.tsx  # KPI totals, ranked Today's List, 5-step Judge checklist, Reset/End Demo
      invoices/new/page.tsx # Upload PDF/PNG (AI) OR "Use Sample Invoice" OR Manual -> Review & Confirm
      buyer/[id]/page.tsx # Case file: provenance chips, formulas, gaps, record payment, AI Email Draft
      settings/page.tsx   # Valuation as-of date, RBI bank rate (with live feed), supplier profile
      about/page.tsx      # Legal basis, privacy notice, UNVERIFIED statutory assumptions list
      login/page.tsx      # Optional Firebase Auth (Email/Password + Anonymous Judge; uncommitted WIP)
      api/
        invoices/extract/route.ts   # runtime = 'nodejs' — Gemini multimodal extraction (max 4 MB + magic bytes)
        drafts/email/route.ts       # runtime = 'nodejs' — Gemini email/WhatsApp drafter + grounding guard
        rates/rbi/route.ts          # runtime = 'nodejs' — Cached RBI Bank Rate feed (60s ?force=1 cooldown)
        sample-invoices/route.ts    # runtime = 'nodejs' — Lists synthetic PDFs in public/sample-invoices
  tests/
    engine.test.ts            # Clock, interest, 43B(h), stage, priority, payment recalculation, UTC check
    engine-complete.test.ts   # FY end, action recommender, MSEFC summary, CSV loader/exporter, exact parsing
    engine-properties.test.ts # Seeded invariants, TZ/DST/IST rollover, skipped UNVERIFIED CA golden stub
    guards.test.ts            # Blocks hallucinated currency/dates/words; checks prompt-injection isolation
    llm.test.ts               # Mocked LlmClient retry/Zod-feedback/attempt-cap tests
    rbi-rates.test.ts         # RBI HTML rate parser bounds and ?force=1 cooldown
    sample-seed.test.ts       # Verifies raw sample inputs contain zero pre-computed outputs & safe dedupe
    upload.test.ts            # PDF/PNG/JPEG/WebP magic-byte verification
```

*(Note: Originally 4 UI routes + 2 server API routes; later extended with `/settings`, `/about`, `/api/rates/rbi`, `/api/sample-invoices`, and WIP Firebase Auth routes.)*

### Real-User Parity (`Start Empty` & `End Demo`)
Every decided MVP feature uses the **exact same code paths** for real users and judges (Judge Mode only inserts 5 synthetic raw buyers into `store.ts`):
- Inline **Add / Edit / Delete Buyer** (name, email, phone, optional GSTIN) on `/dashboard` & `/invoices/new`.
- **Add Invoice** (AI PDF/image upload **or** manual entry) → **Review & Confirm Gate** → **Edit / Delete Invoice**.
- **Record / Delete Payment** (full or partial) with instant live engine recalculation.
- **AI Email Draft + Grounding Guard** → review checkbox → `mailto:` / `wa.me` using the buyer's real email/phone.
- **Empty-Start Verification (Phase 5):** Start Empty → create buyer → upload fresh PDF/PNG → edit & confirm → record part-payment → draft guarded email → reload tab (persists) → delete cleanly.

---

## 3. Pure Engine Defaults (Check `../docs/ASSUMPTIONS.md`)

- **Bank rate:** `625` bps (`6.25%` p.a., RBI release 4 Dec 2026); `3× = 1875` bps (`18.75%` p.a. / `1.5625%` per month). Mid-period rate choice is `UNVERIFIED, needs CA confirmation`.
- **Appointed due date:** `base = acceptanceDate ?? deliveryDate ?? invoiceDate`; `due = base + (hasWrittenAgreement ? min(agreedCreditDays, 45) : 15)`. Written agreement without `agreedCreditDays` flags a gap and blocks calc.
- **Interest start:** `appointedDueDate + 1 day`. Monthly compound rests via `addMonthsClamped` + actual-days simple interest on final partial month (`365`-day base placeholder, `UNVERIFIED`).
- **Partial payment allocation:** `principal_first` placeholder (`UNVERIFIED, needs CA confirmation`).
- **Rounding:** half-up integer paise once per monthly rest (`UNVERIFIED`).
- **43B(h) / 37(2)(g) tax exposure flag:** `true` iff `asOf > appointedDueDate && outstandingPaise > 0 && class in {'micro','small'} && !isTrader && udyamRegistered`. Always worded as `"flag"` (deduction deferred to payment year, not a tax bill).
- **Stages:** `0` (not due), `1` (1–15d Gentle reminder), `2` (16–45d Firm reminder), `3` (46–90d Final notice w/ interest + 43B(h) point), `4` (91+d OR unresponsive on overdue invoice → Pre-MSEFC notice).
- **Priority score (`0–100`):** `W_OUTSTANDING = 35`, `W_AGE = 25` (cap `180d`), `W_INTEREST = 20`, `W_EXPOSURE = 10`, `W_GAP_OR_RISK = 10` (replaces promise-reliability weight in MVP since Reply Reader is deferred; or `0` when `<3` promises once added).

---

## 4. API Contracts

### `POST /api/invoices/extract`
- **Runtime:** `nodejs`, `maxDuration = 60`
- **Input:** `multipart/form-data` with `file` (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`, max `5 MB` — safe for Vercel Hobby request body limit!).
- **Output (`200`):**
  ```json
  {
    "source": "ai",
    "model": "gemini-...",
    "extraction": {
      "buyerName": "string | null",
      "invoiceNumber": "string | null",
      "invoiceDate": "YYYY-MM-DD | null",
      "deliveryDate": "YYYY-MM-DD | null",
      "acceptanceDate": "YYYY-MM-DD | null",
      "principalPaise": 12345600,
      "hasWrittenAgreement": true,
      "agreedCreditDays": 30,
      "unreadableFields": [],
      "fieldQuotes": {}
    }
  }
  ```
- **Fallback (`429`/`502`/`503`):** `{ "source": "fallback", "reason": "...", "message": "AI unavailable — enter details manually." }`

### `POST /api/drafts/email`
- **Runtime:** `nodejs`, `maxDuration = 30`
- **Input (Zod validated):** confirmed buyer case summary, stage (`1–4`), channel (`email` | `whatsapp`), supplier profile name.
- **Process:**
  1. Build allowed `placeholderMap` from confirmed engine results (e.g. `{{total_due}}`, `{{principal}}`, `{{interest}}`, `{{appointed_due}}`, `{{days_overdue}}`, `{{invoice_numbers}}`, `{{buyer_name}}`, `{{supplier_name}}`).
  2. Call Gemini to generate `{ subject, templateBody, usedPlaceholders }` using ONLY `{{placeholders}}` for money/dates.
  3. Fill placeholders deterministically in TypeScript.
  4. Run `guards.checkRenderedDraft(renderedText, allowedValues)` — retry once on failure; if still failing, return `source: 'fallback'` or `422 GUARD_FAILED` with `unverifiedTokens[]`.
- **Output (`200`):** `{ source: 'ai' | 'fallback', label, subject, body, guard: { passed: true, checkedTokens: [...] }, model? }`

---

## 5. Synthetic Sample Data (Raw Inputs Only)

Using **relative dates anchored to `asOf` (today in `Asia/Kolkata`)** so the overdue story stays identical regardless of run date:
1. **Meera Precision Works (SAMPLE-B01)** — 120d overdue, large amount, written 30d agreement, missing acceptance proof → **Stage 4 (Pre-MSEFC Notice)**
2. **Deccan Packaging Co. (SAMPLE-B02)** — 62d overdue, written 45d agreement, partial payment already recorded → **Stage 3 (Final Notice + 43B(h) flag)**
3. **Kaveri Agro Components (SAMPLE-B03)** — 34d overdue, no written agreement (15d statutory clock!) → **Stage 2 (Firm Reminder)**
4. **Solapur Textile Traders (SAMPLE-B04)** — 9d overdue, written 30d agreement → **Stage 1 (Gentle Reminder)**
5. **Sahyadri Toolings (SAMPLE-B05)** — Not due yet (due in +10d) → **Stage 0 (No action)**

*(All GSTINs/names/emails strictly synthetic, e.g. `SAMPLE-GSTIN-*`, `accounts@sample-buyer.example`.)*
