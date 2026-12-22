import type { EmailDraftRequest } from "./schemas";

export interface GuardResult {
  passed: boolean;
  checkedTokens: string[];
  unverifiedTokens: string[];
}

export const ALLOWED_PLACEHOLDERS = [
  "{{buyer_name}}",
  "{{supplier_name}}",
  "{{invoice_numbers}}",
  "{{invoice_count}}",
  "{{credit_terms}}",
  "{{total_due}}",
  "{{principal}}",
  "{{interest}}",
  "{{partial_paid}}",
  "{{last_payment_date}}",
  "{{appointed_due}}",
  "{{days_overdue}}",
  "{{as_of}}",
] as const;

export function buildPlaceholderMap(req: EmailDraftRequest): Record<string, string> {
  return {
    "{{buyer_name}}": req.buyerName,
    "{{supplier_name}}": req.supplierName,
    "{{invoice_numbers}}": req.invoiceNumbers,
    "{{invoice_count}}": String(req.invoiceCount ?? 1),
    "{{credit_terms}}": req.creditTermsSummary || "MSMED statutory terms",
    "{{total_due}}": req.totalDueFormatted,
    "{{principal}}": req.principalFormatted,
    "{{interest}}": req.interestFormatted,
    "{{partial_paid}}": req.partialPaidFormatted || "₹0.00",
    "{{last_payment_date}}": req.lastPaymentDateDisplay || "—",
    "{{appointed_due}}": req.appointedDueDateDisplay,
    "{{days_overdue}}": String(req.daysOverdue),
    "{{as_of}}": req.asOfDisplay,
  };
}

export function fillPlaceholders(template: string, map: Record<string, string>): string {
  let result = template;
  for (const [token, value] of Object.entries(map)) {
    result = result.replaceAll(token, value);
  }
  return result;
}

/**
 * Normalize numeric string by stripping currency symbols, commas, and spaces.
 */
function normalizeNumberToken(token: string): string {
  return token.replace(/[₹,\s]/g, "").replace(/\.00$/, "");
}

/**
 * Deterministic grounding guard.
 * Verifies that every rendered rupee amount, percentage, date, or unreplaced placeholder
 * strictly matches the confirmed case-file placeholder map.
 */
export function checkRenderedDraft(
  renderedText: string,
  placeholderMap: Record<string, string>,
  rawTemplate?: string,
): GuardResult {
  const checkedTokens: string[] = [];
  const unverifiedTokens: string[] = [];

  // 1. Block any unreplaced {{...}} placeholder
  const unreplacedMatches = renderedText.match(/\{\{[^}]+\}\}/g) ?? [];
  for (const tok of unreplacedMatches) {
    unverifiedTokens.push(tok);
  }

  // 2. If raw template is provided, check that no unauthorized raw rupee/date digits were injected by the AI
  if (rawTemplate) {
    const rawRupeeMatches = rawTemplate.match(/₹\s?[\d,]+(?:\.\d{1,2})?/g) ?? [];
    for (const tok of rawRupeeMatches) {
      unverifiedTokens.push(`RAW_IN_TEMPLATE:${tok}`);
    }
    const rawIsoMatches = rawTemplate.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [];
    for (const tok of rawIsoMatches) {
      unverifiedTokens.push(`RAW_DATE_IN_TEMPLATE:${tok}`);
    }
  }

  // 3. Build allowed normalized values from confirmed placeholder map
  const allowedNumbers = new Set<string>();
  const allowedDates = new Set<string>();

  for (const val of Object.values(placeholderMap)) {
    const numMatches = val.match(/[\d,]+(?:\.\d{1,2})?/g) ?? [];
    for (const m of numMatches) {
      allowedNumbers.add(normalizeNumberToken(m));
    }
    allowedDates.add(val.trim().toLowerCase());
  }

  // Standard statutory identifiers referenced in safe legal copy
  const allowedStatutoryNums = new Set(["16", "15", "45", "43", "37", "2", "18.75", "6.25", "3"]);

  // 4. Verify every rupee amount in rendered text
  const rupeeMatches = renderedText.match(/₹\s?[\d,]+(?:\.\d{1,2})?/g) ?? [];
  for (const tok of rupeeMatches) {
    checkedTokens.push(tok);
    const norm = normalizeNumberToken(tok);
    if (!allowedNumbers.has(norm)) {
      unverifiedTokens.push(tok);
    }
  }

  // 5. Verify any ISO date (YYYY-MM-DD) in rendered text
  const isoMatches = renderedText.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [];
  for (const tok of isoMatches) {
    checkedTokens.push(tok);
    if (!allowedDates.has(tok.toLowerCase())) {
      unverifiedTokens.push(tok);
    }
  }

  // 6. Verify any percentages in rendered text
  const pctMatches = renderedText.match(/\b\d+(?:\.\d+)?%/g) ?? [];
  for (const tok of pctMatches) {
    checkedTokens.push(tok);
    const bare = tok.replace("%", "");
    if (!allowedStatutoryNums.has(bare)) {
      unverifiedTokens.push(tok);
    }
  }

  // 7. Verify large standalone numbers (>= 3 digits)
  const bigNumMatches = renderedText.match(/\b\d[\d,]{2,}(?:\.\d{1,2})?\b/g) ?? [];
  for (const tok of bigNumMatches) {
    const norm = normalizeNumberToken(tok);
    const isYearInDate = Array.from(allowedDates).some((d) => d.includes(norm));
    if (isYearInDate || norm === "2006" || norm === "2026") continue;
    checkedTokens.push(tok);
    if (!allowedNumbers.has(norm)) {
      unverifiedTokens.push(tok);
    }
  }

  return {
    passed: unverifiedTokens.length === 0,
    checkedTokens: Array.from(new Set(checkedTokens)),
    unverifiedTokens: Array.from(new Set(unverifiedTokens)),
  };
}
