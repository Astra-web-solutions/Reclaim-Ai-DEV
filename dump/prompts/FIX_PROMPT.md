# Fix Prompt: Reclaim AI LARPATHON MVP — Edge Case Bugs & Improvements

## Context
This is a 6-hour hackathon MVP (Reclaim AI) for LARPATHON. The codebase is a Next.js 15 + TypeScript + Tailwind app with a **pure deterministic engine** (`src/engine/`) that calculates MSMED Act due dates, Sec 16 compound interest (BigInt paise), Sec 43B(h) flags, stages 0–4, and priority scores. AI (Gemini) is used only for invoice extraction and email drafting — **AI never does math**.

**Current status:** All 28 tests pass, build is clean, no TS errors. Two edge-case bugs and several improvements identified.

---

## 🎯 Required Fixes (Do Before Demo)

### 1. Fix `diffDaysUtc` Rounding Bug
**File:** `src/engine/dates.ts:62-64`

**Current:**
```typescript
export function diffDaysUtc(fromIso: IsoDate, toIso: IsoDate): number {
  return Math.round((toUtcMs(toIso) - toUtcMs(fromIso)) / MS_PER_DAY);
}
```

**Problem:** `Math.round` uses banker's rounding (round to even on `.5`). For day differences, should use `Math.floor` (truncate toward zero) since UTC milliseconds are exact.

**Fix:**
```typescript
export function diffDaysUtc(fromIso: IsoDate, toIso: IsoDate): number {
  return Math.floor((toUtcMs(toIso) - toUtcMs(fromIso)) / MS_PER_DAY);
}
```

**Test to add** (`tests/engine.test.ts`):
```typescript
it("diffDaysUtc uses floor not round", () => {
  // Exact 1.5 days in ms (theoretical, but guards against any DST edge)
  const ms = 1.5 * 86_400_000;
  // Can't easily construct, but verify floor behavior:
  expect(diffDaysUtc("2026-01-01", "2026-01-02")).toBe(1);
  expect(diffDaysUtc("2026-01-02", "2026-01-01")).toBe(-1);
});
```

---

### 2. Fix `partialDays` Off-by-One in Interest Calculation
**File:** `src/engine/interest.ts:123`

**Current:**
```typescript
const partialDays = diffDaysUtc(periodStart, asOf) + (fullMonths === 0 ? 1 : 0);
```

**Problem:** When `interestStartDate === asOf` (same day), `diffDaysUtc` returns 0, but `+1` makes it 1 day of interest. Legal convention for "interest starts day after due date" needs verification.

**Action Required:**
1. Check MSMED Act Sec 16 / RBI guidance: is interest charged for the **day of** `interestStartDate` or starting **next day**?
2. If "starts on `appointedDueDate + 1`" means **inclusive**, keep `+1`. If exclusive, remove it.
3. Add explicit test for boundary case.

**Test to add** (`tests/engine.test.ts`):
```typescript
it("interest boundary: interestStartDate === asOf yields correct partialDays", () => {
  const inv = makeInvoice({
    principalPaise: 100_000 * 100,
    acceptanceDate: "2026-01-01",
    agreedCreditDays: 30,
  });
  // Due: 2026-01-31, Interest start: 2026-02-01
  const clock = computeClock(inv, "2026-02-01").value;
  const res = computeSec16Interest(inv.principalPaise, [], clock, "2026-02-01");
  // Expected: partialDays = 0 or 1 depending on legal convention
  // Document the decision in a comment!
  expect(res.value.partialDays).toBe(/* 0 or 1 */);
});
```

---

### 3. Add Negative Guard for `agreedCreditDays` in Clock
**File:** `src/engine/clock.ts:65-72`

**Current:**
```typescript
if (invoice.hasWrittenAgreement && invoice.agreedCreditDays !== null) {
  if (invoice.agreedCreditDays > MAX_AGREED_CREDIT_DAYS) {
    creditDaysApplied = MAX_AGREED_CREDIT_DAYS;
    cappedAt45 = true;
    unverifiedNotes.push(UNVERIFIED_NOTES.agreedCap);
  } else {
    creditDaysApplied = invoice.agreedCreditDays; // No negative check!
  }
}
```

**Fix:**
```typescript
} else {
  creditDaysApplied = Math.max(0, invoice.agreedCreditDays);
}
```

**Test to add** (`tests/engine.test.ts`):
```typescript
it("clamps negative agreedCreditDays to 0", () => {
  const inv = makeInvoice({
    hasWrittenAgreement: true,
    agreedCreditDays: -10, // somehow bypassed Zod
    acceptanceDate: "2026-01-01",
  });
  const res = computeClock(inv, "2026-02-01");
  expect(res.value.creditDaysApplied).toBe(0);
  expect(res.value.appointedDueDate).toBe("2026-01-01");
});
```

---

## 🔧 Recommended Improvements (Post-Demo)

### 4. Export `divRoundHalfUp` for Testing
**File:** `src/engine/interest.ts:21-23`

**Change:** Add `export` keyword:
```typescript
export function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  return (numerator * 2n + denominator) / (2n * denominator);
}
```

**Add test** (`tests/engine.test.ts`):
```typescript
import { divRoundHalfUp } from "@/engine/interest";

it("divRoundHalfUp rounds correctly", () => {
  expect(divRoundHalfUp(100n, 3n)).toBe(33n);     // 33.33 -> 33
  expect(divRoundHalfUp(101n, 3n)).toBe(34n);     // 33.66 -> 34
  expect(divRoundHalfUp(156250n, 10000n)).toBe(16n); // 15.625 -> 16
});
```

---

### 5. Add `localStorage` Version Migration Helper
**File:** `src/lib/store.ts`

**Add:** Migration function for future schema changes:
```typescript
const STORAGE_VERSION = 1;

export function migrateState(raw: unknown): ReclaimState {
  // Future: handle version upgrades
  return createEmptyState(false);
}
```

---

### 6. Improve RBI Rate Parser Reliability
**File:** `src/lib/rbi-rates.ts`

**Current:** Regex parsing of HTML (brittle).

**Better approach:** Use RBI's official CSV/API if available, or at minimum:
- Add multiple selector fallbacks
- Cache parsed rate with longer TTL
- Log parsing failures for debugging

---

### 7. Per-User Rate Limiting (Not Global)
**Files:** `.env.example`, `src/lib/llm.ts`

**Current:** `LLM_GLOBAL_DAILY_CALL_CAP` affects all judges.

**Fix:** Track calls per session/user in `localStorage` or server-side KV.

---

## ✅ Verification Checklist

Run after each fix:
```bash
npm test          # All 28+ tests pass
npm run typecheck # No TS errors
npm run build     # Clean build
```

**Manual smoke test:**
1. Load sample data → verify 2 overdue buyers (syn-b01: 12d, syn-b02: 2d)
2. Open buyer → record partial payment → verify interest recalculates live
3. Generate email draft → verify grounding guard passes
4. Settings → change RBI rate → verify all cases recalculate

---

## 📝 Notes for Agent

- **Do not modify** `src/engine/types.ts` or public API signatures
- **Do not add** external dependencies to `src/engine/`
- **Preserve** all `UNVERIFIED` notes and legal disclaimers
- **Keep** AI extraction and drafting as optional fallbacks
- **Test file location:** `tests/engine.test.ts` (add new `describe` blocks)