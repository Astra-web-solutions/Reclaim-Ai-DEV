# Project Rules — LARPATHON (Reclaim AI 6-Hour MVP)

Scope is locked to `PLAN.md` and `SCOPE.md`.

## Strict Rules
- **No secrets:** Never read, print, commit, or expose `.env*` or `*firebase-adminsdk*.json`. Keep `GEMINI_API_KEY` server-side only (`export const runtime = 'nodejs'`).
- **Synthetic data only:** All demo buyers, GSTINs, invoices, and emails must remain synthetic.
- **AI never does math:** All monetary math uses integer paise (`BigInt` inside `interest.ts`) in pure `src/engine/` (zero DB/AI/Next imports).
- **Confirm gate & grounding guard:** AI invoice extraction outputs `unconfirmed` only; AI email drafts use `{{placeholders}}` filled by code and checked by `src/lib/guards.ts`.
- **Legal disclaimers:** Preserve `"Not legal advice. Verify with your CA."` and `UNVERIFIED` markers on unconfirmed statutory assumptions.
- **Hackathon compliance:** Do NOT create/push the public GitHub repository before **12:00 PM IST on December 22, 2026**.
- **Phase-gated:** Work one phase at a time per `PLAN.md`. Run tests/build after each phase and commit cleanly once the repo is initialized.

## Validated Feature Index (Token-Saving Entry Point)
- **Single source of live features:** Read [`FEATURES.md`](FEATURES.md) first before exploring the repo. It lists **only validated and running** routes, APIs, engine modules, libraries, components, and tests so agents do not waste tokens scanning unrelated files.
- Do not assume features outside `FEATURES.md` are built or live; keep `FEATURES.md` updated whenever a validated feature is added, changed, or removed.
