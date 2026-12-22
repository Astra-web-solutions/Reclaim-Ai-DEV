import { describe, expect, it } from "vitest";
import { computeAllBuyerCases } from "../src/engine";
import { buildSampleSeed } from "../src/lib/sample-seed";

describe("Synthetic sample seed (6 GST invoice PNGs, raw inputs only)", () => {
  it("contains zero pre-computed output fields on buyers or invoices", () => {
    const seed = buildSampleSeed("2026-12-22");
    expect(seed.buyers).toHaveLength(6);
    expect(seed.invoices).toHaveLength(6);

    for (const inv of seed.invoices) {
      const record = inv as unknown as Record<string, unknown>;
      expect(record).not.toHaveProperty("appointedDueDate");
      expect(record).not.toHaveProperty("daysOverdue");
      expect(record).not.toHaveProperty("interestPaise");
      expect(record).not.toHaveProperty("totalDuePaise");
      expect(record).not.toHaveProperty("stage");
      expect(record).not.toHaveProperty("priorityScore");
      expect(Number.isInteger(inv.principalPaise)).toBe(true);
    }
  });

  it("computes live overdue stages, interest, and 43B(h) flags via pure engine", () => {
    const asOf = "2026-12-22";
    const seed = buildSampleSeed(asOf);
    const cases = computeAllBuyerCases(
      seed.buyers,
      seed.invoices,
      seed.payments,
      seed.profile,
      asOf,
    );

    const overdue = cases.filter((c) => c.maxDaysOverdue > 0);
    const notDue = cases.filter((c) => c.maxDaysOverdue === 0);

    // As of 2026-12-22: Sunrise (12d overdue) & Reliance (2d overdue) are Stage 1 + 43B(h); rest are Stage 0
    expect(overdue).toHaveLength(2);
    expect(notDue).toHaveLength(4);
    expect(overdue[0]?.hasExposure43Bh).toBe(true);
    expect(overdue[0]?.totalInterestPaise).toBeGreaterThan(0);
    expect(cases.find((c) => c.buyer.id === "syn-b01")?.maxDaysOverdue).toBe(12);
    expect(cases.find((c) => c.buyer.id === "syn-b02")?.maxDaysOverdue).toBe(2);
  });
});
