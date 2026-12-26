# Reclaim AI — Get paid what you are owed, with proof

Delayed-payment recovery copilot for Indian micro and small suppliers under the **MSMED Act** (built for **LARPATHON**, Dec 22, 2026).

> **Not legal advice. Verify with your CA.**  
> **Synthetic data only during this demo** — uploaded invoices are sent to Gemini for extraction.

## Core Architecture (Never Cut)
1. **AI reads & drafts — AI NEVER does the math.**
2. **Pure Deterministic Engine (`src/engine/`):** Zero DB/AI/Next imports. Computes appointed due dates (`15d` default / `min(agreed, 45d)` written agreement), MSMED Sec 16 compound interest (`BigInt` whole integer paise at `3×` RBI bank rate `6.25%` = `18.75%` p.a.), Sec 43B(h) / Sec 37(2)(g) tax-deduction deferral flag, stage (`0–4`), gap alerts, and priority score (`0–100`) with full formula working shown.
3. **Human-in-the-Loop Confirm Gate:** AI-extracted invoice fields start as `unconfirmed` and NEVER enter totals, ranking, or emails until explicitly confirmed.
4. **Grounded Email/WhatsApp Drafting (No Auto-Send):** AI drafts stage-matched follow-ups using `{{placeholders}}` filled deterministically by code. `src/lib/guards.ts` checks every rendered number & date token and blocks ungrounded outputs. Ticking the review checkbox unlocks `mailto:` / `wa.me`.
5. **Honest Fallbacks & `UNVERIFIED` Tags:** If Gemini is unavailable or rate-limited, extraction falls back to manual entry and drafting falls back to labelled `"Template result (AI unavailable)"`. Statutory conventions awaiting CA confirmation carry explicit `UNVERIFIED` markers.

## Quick Start

```bash
npm install
cp .env.example .env.local   # Add LLM_API_KEY (or GEMINI_API_KEY) server-side only
npm test                     # Run Vitest unit tests (engine, guards, sample seed)
npm run typecheck            # TypeScript strict check
npm run build                # Production Next.js build
npm run dev                  # Start local dev server
```

## Key Routes
- `/` — Landing & one-click **Continue as Judge & Load Sample Data** (or **Start Empty**)
- `/login` — Optional Firebase Auth (**Email/Password** sign in/up + **Anonymous Judge** session + sign-out); falls back to local demo mode when Firebase env vars are unset
- `/dashboard` — KPI summary, 5-step demo checklist, inline Add/Delete Buyer, ranked priority list
- `/invoices/new` — Upload PDF/PNG/JPEG/WebP, 1-click sample PDFs, or manual entry → **Review & Confirm Gate**
- `/buyer/[id]` — Full case file, formula workings, gap alerts, live partial/full payment recalculation, guarded AI Email/WhatsApp drafter, printable summary
- `POST /api/auth/session` / `GET /api/auth/session` — Server-only (`runtime = 'nodejs'`) Firebase ID token verification, `{ role: 'authenticated' }` custom claim sync (ready for Supabase Third-Party Auth), and HttpOnly `__session` cookie management
- `POST /api/auth/signout` — Clears the HttpOnly session cookie
- `POST /api/invoices/extract` — Server-only (`runtime = 'nodejs'`) Gemini multimodal extractor
- `POST /api/drafts/email` — Server-only (`runtime = 'nodejs'`) Gemini email/WhatsApp drafter + grounding guard

## Environment Variables (Server-Only Secrets)
See [`.env.example`](.env.example). Never expose `GEMINI_API_KEY`, `LLM_API_KEY`, `FIREBASE_ADMIN_*`, or `SUPABASE_SECRET_KEY` with a `NEXT_PUBLIC_` prefix.

## Firebase Auth Setup (Optional — Local Demo Works Without It)
1. Enable **Email/Password** and **Anonymous** sign-in in Firebase Console → Authentication → Sign-in method.
2. Add `localhost` and your production domain under Authentication → Settings → Authorized domains (hostnames only, no protocol/port).
3. Populate `NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_ADMIN_*`, `AUTH_SESSION_COOKIE_NAME=__session`, and `JUDGE_ENTRY_ENABLED=true` in `.env.local` (never commit `.env.local` or `*firebase-adminsdk*.json`).
4. For the next scale-up step (Supabase Postgres + Storage + RLS), register your Firebase Project ID under Supabase → Auth → Third-Party Auth.

## Tech Stack
- **Next.js 15 (App Router, TypeScript strict)** + **Tailwind CSS v4**
- **Zod** for schema validation at API & form boundaries
- **Vitest** for pure engine, grounding guard, and raw-seed unit tests
- **Google Gemini API (`@google/genai`)** behind a single server-side wrapper with timeouts, retries, and labelled fallbacks

## For Judges
1. Open the app (live deployment URL: TBD — add production URL once deployed) and click **Continue as Judge & Load Samples** (or use local demo mode when Firebase env vars are unset).
2. Inspect the ranked `/dashboard` (12 synthetic invoices across 8 buyers — raw inputs only, computed live by `src/engine/`).
3. Open **Add Invoice** (`/invoices/new`) to test AI PDF/image extraction (falls back honestly to manual entry when AI is unavailable) and confirm fields at Step 2.
4. Open any buyer (`/buyer/[id]`) to inspect formula workings, record a partial payment (live recalculation), and generate a guarded Email/WhatsApp draft (`mailto:` / `wa.me` unlocked only after review checkbox).
5. Use **Reset Demo** to wipe workspace data cleanly from browser storage.

## Acknowledgements
Architectural inspiration for typed provenance, explicit reference links, and gap tracking comes from the [Irys Stateful Swarms](https://github.com/dl1683/irys-stateful-swarms) blackboard pattern (MIT). Reclaim AI currently uses a local store (`src/lib/store.ts`) with a planned Postgres Blackboard implementation behind a repository interface.

## Contributing
- Keep `src/engine/` pure (zero DB, AI, network, or framework imports).
- Use integer paise, basis points, and UTC `YYYY-MM-DD` strings — no float currency.
- Never commit `.env*`, `*firebase-adminsdk*.json`, or real customer/invoice data.
- Run `npm test` and `npm run typecheck` before opening a PR (note: `npm run lint` awaits ESLint setup).

## License
See [LICENSE](LICENSE).
