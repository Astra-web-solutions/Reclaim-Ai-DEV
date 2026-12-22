import { BANK_RATE_BPS, SEC16_MULTIPLIER } from "@/engine/constants";

export const RBI_SOURCE_URL = "https://www.rbi.org.in/";

export interface RbiRatePayload {
  source: "live" | "fallback";
  bankRateBps: number;
  bankRatePercent: string;
  sec16AnnualPercent: string;
  repoRatePercent: string | null;
  msfRatePercent: string | null;
  sdfRatePercent: string | null;
  sourceUrl: string;
  checkedAt: string;
  note: string;
}

function extractPercentForLabel(html: string, labelPattern: string): number | null {
  const re = new RegExp(
    `${labelPattern}[\\s\\S]{0,160}?<td[^>]*>[\\s\\S]{0,40}?:\\s*(\\d{1,2}\\.\\d{1,2})\\s*%`,
    "i",
  );
  const match = re.exec(html);
  if (!match?.[1]) return null;
  const val = Number(match[1]);
  if (!Number.isFinite(val) || val < 1 || val > 20) return null;
  return val;
}

/**
 * Pure parser for the official RBI homepage Current Rates HTML table.
 * Enforces sanity bounds (3.00% <= Bank Rate <= 15.00%) so malformed HTML
 * can never corrupt deterministic interest calculations.
 */
export function parseRbiRatesHtml(html: string, checkedAt: string = new Date().toISOString()): RbiRatePayload | null {
  const bankRate = extractPercentForLabel(html, "Bank\\s+Rate");
  if (bankRate === null || bankRate < 3 || bankRate > 15) {
    return null;
  }

  const bankRateBps = Math.round(bankRate * 100);
  const repoRate = extractPercentForLabel(html, "Policy\\s+Repo\\s+Rate");
  const msfRate = extractPercentForLabel(html, "Marginal\\s+Standing\\s+Facility\\s+Rate");
  const sdfRate = extractPercentForLabel(html, "Standing\\s+Deposit\\s+Facility\\s+Rate");

  return {
    source: "live",
    bankRateBps,
    bankRatePercent: (bankRateBps / 100).toFixed(2),
    sec16AnnualPercent: ((bankRateBps * SEC16_MULTIPLIER) / 100).toFixed(2),
    repoRatePercent: repoRate !== null ? repoRate.toFixed(2) : null,
    msfRatePercent: msfRate !== null ? msfRate.toFixed(2) : null,
    sdfRatePercent: sdfRate !== null ? sdfRate.toFixed(2) : null,
    sourceUrl: RBI_SOURCE_URL,
    checkedAt,
    note: "Fetched live from Reserve Bank of India (rbi.org.in).",
  };
}

export function buildFallbackRbiRate(
  checkedAt: string = new Date().toISOString(),
  reason?: string,
): RbiRatePayload {
  return {
    source: "fallback",
    bankRateBps: BANK_RATE_BPS,
    bankRatePercent: (BANK_RATE_BPS / 100).toFixed(2),
    sec16AnnualPercent: ((BANK_RATE_BPS * SEC16_MULTIPLIER) / 100).toFixed(2),
    repoRatePercent: null,
    msfRatePercent: null,
    sdfRatePercent: null,
    sourceUrl: RBI_SOURCE_URL,
    checkedAt,
    note:
      reason ??
      `Live RBI fetch unavailable — using verified cached default (${(BANK_RATE_BPS / 100).toFixed(2)}%, RBI release 4 Dec 2026).`,
  };
}

