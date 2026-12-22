import { describe, expect, it } from "vitest";
import { buildPlaceholderMap, checkRenderedDraft, fillPlaceholders } from "../src/lib/guards";
import { buildFallbackTemplate } from "../src/lib/templates";
import type { EmailDraftRequest } from "../src/lib/schemas";

const sampleReq: EmailDraftRequest = {
  buyerName: "Meera Precision Works",
  supplierName: "Kiran Precision Components",
  stage: 3,
  channel: "email",
  totalDueFormatted: "₹4,51,234.50",
  principalFormatted: "₹4,25,000.00",
  interestFormatted: "₹26,234.50",
  appointedDueDateDisplay: "24 Aug 2026",
  daysOverdue: 120,
  invoiceNumbers: "INV-2026-041",
  invoiceCount: 1,
  creditTermsSummary: "written agreement (30-day credit clock)",
  partialPaidFormatted: "",
  lastPaymentDateDisplay: "",
  hasMissingAcceptanceProof: false,
  isUnresponsive: false,
  customNote: "",
  hasExposure43Bh: true,
  asOfDisplay: "22 Dec 2026",
};

describe("Grounding guard for email drafts", () => {
  it("passes when placeholders are filled from confirmed facts", () => {
    const map = buildPlaceholderMap(sampleReq);
    const tpl = buildFallbackTemplate(sampleReq);
    const rendered = `${fillPlaceholders(tpl.subject, map)}\n${fillPlaceholders(tpl.templateBody, map)}`;
    const guard = checkRenderedDraft(rendered, map, tpl.templateBody);
    expect(guard.passed).toBe(true);
    expect(guard.unverifiedTokens).toEqual([]);
  });

  it("blocks hallucinated rupee amounts in rendered output", () => {
    const map = buildPlaceholderMap(sampleReq);
    const hallucinated = "Please pay ₹9,99,999.00 immediately for INV-2026-041.";
    const guard = checkRenderedDraft(hallucinated, map);
    expect(guard.passed).toBe(false);
    expect(guard.unverifiedTokens).toContain("₹9,99,999.00");
  });

  it("blocks raw rupee amounts injected inside AI template before placeholder fill", () => {
    const map = buildPlaceholderMap(sampleReq);
    const badTemplate = "Please pay ₹4,51,234.50 by {{appointed_due}}.";
    const rendered = fillPlaceholders(badTemplate, map);
    const guard = checkRenderedDraft(rendered, map, badTemplate);
    expect(guard.passed).toBe(false);
    expect(guard.unverifiedTokens.some((t) => t.startsWith("RAW_IN_TEMPLATE"))).toBe(true);
  });

  it("blocks unreplaced placeholders", () => {
    const map = buildPlaceholderMap(sampleReq);
    const broken = "Total due is {{unknown_amount}}.";
    const guard = checkRenderedDraft(broken, map);
    expect(guard.passed).toBe(false);
    expect(guard.unverifiedTokens).toContain("{{unknown_amount}}");
  });

  it("blocks hallucinated ISO dates", () => {
    const map = buildPlaceholderMap(sampleReq);
    const badDate = "Your due date was 2025-01-01 and total is ₹4,51,234.50.";
    const guard = checkRenderedDraft(badDate, map);
    expect(guard.passed).toBe(false);
    expect(guard.unverifiedTokens).toContain("2025-01-01");
  });
});
