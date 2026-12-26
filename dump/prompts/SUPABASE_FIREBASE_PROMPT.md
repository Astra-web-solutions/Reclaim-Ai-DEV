# Prompt: Connect Firebase Auth + Supabase (Postgres + Storage) to Reclaim AI

You are a senior full-stack engineer working in the **Reclaim AI** repo (Next.js 15 App Router, React 19, TypeScript strict, Tailwind v4, Zod, Vitest). The 6-hour hackathon MVP is finished and stores everything in browser `localStorage`. Your job is to execute the planned post-hackathon scale-up step: add **Firebase Auth** (login + anonymous judge) and **Supabase Postgres + Storage** with Row Level Security, without changing the product's core rules.

---

## 0. Read these first

- `PLAN.md`, `SCOPE.md`, `GEMINI.md` — project rules / locked scope.
- `src/engine/types.ts` — `SupplierProfile`, `Buyer`, `Invoice`, `Payment`, `Provenance`, `ReclaimState` shapes.
- `src/lib/store.ts` + `src/components/ReclaimProvider.tsx` — the current localStorage store and all operations the UI calls.
- `.env.example` — exact environment variable names (use them verbatim).
- `SUBMISSION_KIT.md` — “Next Scale-Up Phase: Plug in Firebase Auth + Supabase Postgres/RLS”.
- `Reclaim-AI-LARPATHON-Blueprint.pdf` (if present) — background architecture only.

## 1. Current workspace state (already audited)

- Persistence is **localStorage only**: key `reclaim_ai_mvp_state_v2`, inside `src/lib/store.ts`, wrapped by `ReclaimProvider`. No cloud code exists.
- **No Firebase / Supabase dependencies are installed yet** (`package.json` has only Next, React, Zod, lucide-react, @google/genai). No `supabase/` folder or SQL migrations exist.
- `.env.example` already lists all needed variable **names**. `.env.local` exists locally with filled values — it is gitignored. **Never read, print, copy, or commit its values.**
- A Firebase **Admin service-account JSON** exists at repo root; it is gitignored (`*firebase-adminsdk*.json`) — do not touch, move, or commit it.
- `.gitignore` excludes `.env*` (except `.env.example`), `*firebase-adminsdk*.json`, `service-account*.json`. Never weaken this.
- The product is zero-signup by default: `Continue as Judge & Load Sample Data` / `Start Empty` must keep working.

## 2. Non-negotiable project rules

1. `src/engine/` stays pure TypeScript — no DB/auth/network imports; do not change formulas.
2. AI never does math; extracted invoices stay `unconfirmed` behind the confirm gate; `guards.ts` grounding stays intact.
3. No secrets in client code or git: `FIREBASE_ADMIN_PRIVATE_KEY`, `SUPABASE_SECRET_KEY`, `LLM_API_KEY`, `DATABASE_URL` are server-only. Never prefix them `NEXT_PUBLIC_`. Never log tokens/keys.
4. The app must still run and demo correctly when cloud env is missing (localStorage fallback).
5. Keep honest AI fallbacks, legal disclaimers, and `UNVERIFIED` markers unchanged.
6. Demo data stays synthetic.

## 3. Environment variables (names only — no real values in code/docs)

```
# App / demo flags
NEXT_PUBLIC_APP_URL=
NEXT_PUBLIC_DEMO_MODE=
JUDGE_ENTRY_ENABLED=

# Firebase client (public, safe)
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=

# Firebase Admin (SERVER ONLY)
FIREBASE_ADMIN_PROJECT_ID=
FIREBASE_ADMIN_CLIENT_EMAIL=
FIREBASE_ADMIN_PRIVATE_KEY=        # quoted one line, literal \n escapes
AUTH_SESSION_COOKIE_NAME=__session

# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=   # sb_publishable_... safe in browser because RLS
SUPABASE_SECRET_KEY=                    # sb_secret_... bypasses RLS → SERVER ONLY
DATABASE_URL=                           # optional, for running migrations / psql
```

Add any new variables to `.env.example` using `replace_me` placeholders. Do not change the `LLM_*` variables (out of scope here).

## 4. Console setup checklist (manual steps — mark verified when done)

- [ ] Firebase project created (Spark free plan is enough).
- [ ] Firebase → Authentication → Sign-in method → **Email/Password enabled**.
- [ ] Firebase → Authentication → Sign-in method → **Anonymous enabled** (for judge entry).
- [ ] Firebase → Auth → Settings → Authorized domains include `localhost` + the Vercel production domain.
- [ ] Firebase service-account JSON downloaded and kept out of Git.
- [ ] Supabase project created and awake (free tier pauses after ~1 week idle).
- [ ] Supabase → Auth → **Third-Party Auth → Firebase added with the Firebase projectId**.
- [ ] Supabase migrations `0001..0004` applied, including the private bucket **`invoices`**.
- [ ] Vercel env vars added for Production / Preview / Development.
- [ ] One full judge run-through on the production URL (and a phone) before judging.
- [ ] After judging: set `JUDGE_ENTRY_ENABLED=false` and run the documented cleanup (per docs).

## 5. Target architecture (already decided in the docs)

- **Auth:** Firebase Auth client SDK → ID token → Firebase Admin SDK mints an **HttpOnly session cookie** named by `AUTH_SESSION_COOKIE_NAME` (`__session`). Blueprint wording: “Firebase Auth + custom `{ role: 'authenticated' }` claims + `__session` cookies”.
- **Supabase auth bridge:** Supabase **Third-Party Auth with Firebase** (configured with the Firebase projectId). Since the IdP is Firebase, there is **no `auth.uid()`** — RLS must scope rows from the Firebase JWT `sub` claim, e.g. `auth.jwt() ->> 'sub'`. (Blueprint: “Supabase Postgres + RLS (no auth.uid())”.)
- **Persistence:** Postgres tables for the domain data mirroring `src/engine/types.ts`, with **RLS enabled on every table** (docs say “RLS on 10 tables” — design the exact set yourself, see §6).
- **Storage:** **private** Supabase bucket `invoices`, per-user path prefix, direct browser upload with the user's JWT, preview through short-lived signed URLs (never public URLs).
- **Store adapter:** `src/lib/store.ts` is the swappable adapter. Add a Supabase implementation while keeping localStorage for the no-config demo. UI talks only through `ReclaimProvider`; do not rewrite pages or the engine.
- **Server key:** `SUPABASE_SECRET_KEY` bypasses RLS → server-only admin tasks only; normal user queries must go through the user's Firebase JWT and RLS.
- **AI caps (optional, noted in blueprint):** `ai_usage` / `ai_usage_global` tables could track user/anon/global daily caps on Asia/Kolkata day; the 6h MVP used only an in-memory guard.

## 6. Work plan

1. **Baseline:** read the files in §0; run `npm test`, `npm run typecheck`, `npm run build`.
2. **Install deps:** `firebase` (client), `firebase-admin` (server), `@supabase/supabase-js` (and `@supabase/ssr` if useful).
3. **Firebase client init:** module-scoped singleton, SSR-safe, reads only `NEXT_PUBLIC_FIREBASE_*`.
4. **Auth routes** (App Router, `export const runtime = 'nodejs'`):
   - `POST /api/auth/session` — verify Firebase ID token with Admin SDK (`verifyIdToken`), mint cookie with `createSessionCookie(idToken, { expiresIn })`; set cookie name from `AUTH_SESSION_COOKIE_NAME`, `httpOnly`, `secure` in production, `sameSite: 'lax'`, `path: '/'`. (Remember Next.js 15 async `cookies()`.)
   - `POST /api/auth/signout` — clear the cookie.
   - Never accept tokens from query strings; don't log them.
5. **Supabase clients:**
   - Browser: `createBrowserClient` / `createClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { accessToken: async () => (await firebaseAuth.currentUser?.getIdToken()) ?? null })` so requests carry the Firebase JWT.
   - Server route handlers: same authenticated client (cookie-verified session), not the secret key.
6. **SQL migrations** (`supabase/migrations/0001_….sql` … `0004_….sql`):
   - Tables mirroring types: e.g. `supplier_profiles`, `buyers`, `invoices`, `payments`, optional `invoice_gaps`/case notes → docs mention 10 tables; pick a sensible complete set.
   - Each user-owned table: `owner_id text not null` holding the Firebase uid (`auth.jwt() ->> 'sub'`), FKs/indexes.
   - `ALTER TABLE … ENABLE ROW LEVEL SECURITY` on every table, with separate per-operation policies for select/insert/update/delete checking the owner claim.
   - Create the **private** Storage bucket `invoices` plus `storage.objects` policies keyed on a uid path prefix (e.g. `invoices/{uid}/...`).
   - Never disable RLS.
7. **Store adapter:** Supabase-backed implementation with the same operations the UI calls (`addBuyer`, `updateBuyer`, `deleteBuyer`, `addInvoice`, `updateInvoice`, `deleteInvoice`, `confirmInvoice`, `bulkImportCsv`, `addPayment`, `deletePayment`, settings/profile, checklist). Use cloud when there is a session + env config, otherwise localStorage. Provide an explicit local-demo path (`Continue as Judge`). Persist provenance & confirm status unchanged; unconfirmed invoices stay excluded (engine already enforces).
8. **UI (minimal):** sign in / sign up (email+password), “Continue anonymously (judge)” via Firebase anonymous auth, sign-out, show current account. Keep the existing zero-setup demo working. No redesign.
9. **Storage flow:** upload invoice file to `invoices/{uid}/{invoiceId}/{filename}` with the user's JWT; store the object path on the invoice; preview via short-lived signed URL; delete object when invoice is deleted. Extraction still goes through the existing `/api/invoices/extract` flow.
10. **Tests / docs:** unit tests for session/auth helpers and any pure logic; update README + `.env.example` setup notes; run `npm test`, `npm run typecheck`, `npm run build`.

## 7. Security requirements

- Secrets only in server modules (`runtime = 'nodejs'`; consider the `server-only` package boundary). Never import them from a `"use client"` file.
- Never disable RLS “for convenience”; never use the service key for normal user queries.
- Verify with two distinct users that user A cannot select/update/delete user B's rows.
- Bucket stays private; signed URLs are short-lived.
- Don't log ID tokens, cookies, or PII. Synthetic data only.
- Re-run `git check-ignore -v .env.local "*firebase-adminsdk*.json"` after changes; never commit them.

## 8. Acceptance criteria

- [ ] `npm test`, `npm run typecheck`, `npm run build` all pass.
- [ ] With cloud env unset, the app behaves exactly as today (localStorage demo, judge flow intact, no crash).
- [ ] With env set: a visitor can sign up / sign in with Firebase email+password and complete the existing flows; data persists in Supabase across reloads.
- [ ] Anonymous judge auth works when `JUDGE_ENTRY_ENABLED=true`; each anonymous user sees only their own rows; sample data loads.
- [ ] RLS verified: cross-user access denied on all tables; all tables have RLS enabled.
- [ ] Files live in private `invoices` bucket under the user's uid path; signed URL preview works; other users cannot read them.
- [ ] Session cookie is HttpOnly, Secure in prod, SameSite=Lax, named from env; sign-out clears it; server verifies with Firebase Admin.
- [ ] No secret in client bundle, logs, or git.
- [ ] README / `.env.example` updated with setup steps (placeholders only).
- [ ] `src/engine/` pure logic, AI guard, confirm gate, and disclaimers unchanged.

## 9. Out of scope

- Reply Reader, cited MSEFC complaint writer, `/proof` benchmarks, RBI history, tour modal, other roadmap items.
- Switching from Firebase Auth to Supabase Auth.
- Exposing the service key in client code or replacing RLS with service-role queries.
- UI redesigns or renaming core engine concepts/provenance.

## 10. Deliverable

A working, reviewable diff + SQL migrations + a short README setup section listing env vars and the console checklist. Report which steps remain manual (Firebase/Supabase/Vercel console).
