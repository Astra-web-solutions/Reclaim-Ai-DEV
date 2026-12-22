import { diffDaysUtc } from "./dates";
import type {
  ActionRecommendation,
  GapAlert,
  InvoiceComputation,
  IsoDate,
  Payment,
  Stage,
} from "./types";

/**
 * Rule-based Action Recommender (zero AI — deterministic):
 * - Soften tone if buyer paid anything in the last 30 days.
 * - Recommend consolidating notices if 3+ confirmed invoices are overdue.
 * - Recommend Pre-MSEFC Samadhaan filing at Stage 4.
 * - Surface evidence/confirm-gate blockers clearly.
 */
export function recommendAction(params: {
  stage: Stage;
  outstandingPrincipalPaise: number;
  confirmedComputations: InvoiceComputation[];
  allPayments: Payment[];
  gaps: GapAlert[];
  hasExposure43Bh: boolean;
  unconfirmedCount: number;
  asOf: IsoDate;
}): ActionRecommendation {
  const {
    stage,
    outstandingPrincipalPaise,
    confirmedComputations,
    allPayments,
    gaps,
    hasExposure43Bh,
    unconfirmedCount,
    asOf,
  } = params;

  const flags: ActionRecommendation["flags"] = [];

  if (unconfirmedCount > 0) flags.push("UNCONFIRMED_PENDING");
  if (gaps.some((g) => g.code === "MISSING_AGREED_DAYS")) flags.push("BLOCKED_AGREEMENT");
  if (gaps.some((g) => g.code === "MISSING_ACCEPTANCE_PROOF")) flags.push("MISSING_ACCEPTANCE_PROOF");
  if (hasExposure43Bh) flags.push("TAX_EXPOSURE_43BH");

  if (outstandingPrincipalPaise <= 0 || stage === 0) {
    if (unconfirmedCount > 0) {
      return {
        tone: "monitor",
        headline: `Review ${unconfirmedCount} unconfirmed invoice(s)`,
        guidance:
          "Extracted or draft invoices are excluded from totals until confirmed at the human review gate.",
        flags,
      };
    }
    return {
      tone: "monitor",
      headline: outstandingPrincipalPaise <= 0 ? "Account settled" : "Monitor payment clock",
      guidance:
        outstandingPrincipalPaise <= 0
          ? "No outstanding confirmed balance remains."
          : "All confirmed invoices are within their appointed credit period. No reminder needed yet.",
      flags,
    };
  }

  const overdueConfirmedCount = confirmedComputations.filter(
    (c) => c.interest.value.principalRemainingPaise > 0 && c.clock.value.daysOverdue > 0,
  ).length;
  const recentPayment = allPayments.some((p) => {
    const days = diffDaysUtc(p.paidDate, asOf);
    return days >= 0 && days <= 30;
  });

  if (recentPayment) flags.push("RECENT_PAYMENT_30D");
  if (overdueConfirmedCount >= 3) flags.push("CONSOLIDATE_3PLUS");
  if (stage === 4) flags.push("MSEFC_ELIGIBLE");

  const guidanceParts: string[] = [];
  let tone: ActionRecommendation["tone"] =
    stage === 1 ? "soft" : stage === 2 ? "firm" : stage === 3 ? "urgent" : "escalate";
  let headline =
    stage === 1
      ? "Send gentle payment reminder"
      : stage === 2
        ? "Send firm reminder & lock date"
        : stage === 3
          ? "Send final notice with Sec 16 interest"
          : "Prepare Pre-MSEFC Samadhaan notice";

  if (recentPayment) {
    if (tone === "escalate") tone = "urgent";
    else if (tone === "urgent") tone = "firm";
    else if (tone === "firm") tone = "soft";
    headline = `Soften follow-up — recent payment received`;
    guidanceParts.push(
      "Buyer made a payment within the last 30 days. Acknowledge it warmly and ask for a schedule on the remaining balance.",
    );
  }

  if (overdueConfirmedCount >= 3) {
    guidanceParts.push(
      `Consolidate all ${overdueConfirmedCount} overdue invoices into one single statement instead of chasing separately.`,
    );
  }

  if (stage === 4) {
    guidanceParts.push(
      "Eligible for MSEFC Samadhaan reference review if unresolved after final written notice (verify timelines with CA).",
    );
  } else if (hasExposure43Bh) {
    guidanceParts.push(
      "Include a courteous note on the Sec 43B(h) tax-deduction deferral flag before 31 March FY end.",
    );
  }

  if (flags.includes("MISSING_ACCEPTANCE_PROOF")) {
    guidanceParts.push("Request signed acceptance/GRN proof to strengthen your statutory clock.");
  }
  if (flags.includes("BLOCKED_AGREEMENT")) {
    guidanceParts.push("One or more invoices are blocked — enter agreed credit days to unlock calc.");
  }

  return {
    tone,
    headline,
    guidance:
      guidanceParts.join(" ") ||
      "Follow the recommended stage tone and verify all figures before opening your mail/WhatsApp draft.",
    flags,
  };
}
