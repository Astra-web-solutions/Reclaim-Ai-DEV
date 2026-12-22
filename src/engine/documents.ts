import { LEGAL_DISCLAIMER } from "./constants";
import { formatDateDisplay, formatInrPaise } from "./format";
import type { BuyerCaseResult, SupplierProfile } from "./types";

/**
 * Generates an audit-ready MSEFC Case Summary in Markdown (pure deterministic, zero AI).
 */
export function buildMsefcCaseMarkdown(
  buyerCase: BuyerCaseResult,
  profile: SupplierProfile,
): string {
  const lines: string[] = [];

  lines.push(`# MSEFC Case Summary — ${buyerCase.buyer.name}`);
  lines.push("");
  lines.push(`> **${LEGAL_DISCLAIMER}**`);
  lines.push(`> Generated deterministically on **${formatDateDisplay(buyerCase.asOf)}** (whole-paise integer engine, RBI bank rate ${(buyerCase.bankRateBps / 100).toFixed(2)}% p.a., 3× = ${((buyerCase.bankRateBps * 3) / 100).toFixed(2)}% p.a.).`);
  lines.push("");

  lines.push("## 1. Parties");
  lines.push(`- **Supplier:** ${profile.name} (${profile.supplierClass.toUpperCase()}, ${profile.udyamRegistered ? "Udyam-registered" : "Not Udyam-registered"}, ${profile.isTrader ? "Trader" : "Non-trader"})`);
  if (profile.gstin) lines.push(`- **Supplier GSTIN:** ${profile.gstin}`);
  lines.push(`- **Buyer:** ${buyerCase.buyer.name}`);
  lines.push(`- **Buyer Contact:** ${buyerCase.buyer.email}${buyerCase.buyer.phone ? ` | ${buyerCase.buyer.phone}` : ""}`);
  if (buyerCase.buyer.gstin) lines.push(`- **Buyer GSTIN:** ${buyerCase.buyer.gstin}`);
  lines.push("");

  lines.push("## 2. Claim Snapshot");
  lines.push(`- **Escalation Stage:** ${buyerCase.stageLabel}`);
  lines.push(`- **Priority Score:** ${buyerCase.priorityScore}/100 (${buyerCase.priorityReason})`);
  lines.push(`- **Recommended Action:** ${buyerCase.recommendation.headline} — ${buyerCase.recommendation.guidance}`);
  lines.push(`- **Confirmed Invoices:** ${buyerCase.confirmedInvoiceCount} (Unconfirmed excluded: ${buyerCase.unconfirmedInvoiceCount})`);
  lines.push(`- **Total Principal:** ${formatInrPaise(buyerCase.totalPrincipalPaise)}`);
  lines.push(`- **Total Paid:** ${formatInrPaise(buyerCase.totalPaidPaise)}`);
  lines.push(`- **Outstanding Principal:** ${formatInrPaise(buyerCase.outstandingPrincipalPaise)}`);
  lines.push(`- **Accrued Sec 16 Compound Interest:** ${formatInrPaise(buyerCase.totalInterestPaise)}`);
  lines.push(`- **Total Claim Amount:** **${formatInrPaise(buyerCase.totalDuePaise)}**`);
  lines.push(`- **Sec 43B(h) / Sec 37(2)(g) Flag:** ${buyerCase.hasExposure43Bh ? "FLAGGED (deduction may be deferred to payment year)" : "Not flagged"}`);
  if (buyerCase.nextFyEndDate) {
    lines.push(`- **Next Financial Year End:** ${formatDateDisplay(buyerCase.nextFyEndDate)}`);
  }
  lines.push("");

  lines.push("## 3. Invoice-Wise Statutory Working");
  lines.push("| Invoice # | Status | Base Date | Due Date | Days Overdue | Principal | Paid | Interest | Total Due |");
  lines.push("|---|---|---|---|---:|---:|---:|---:|---:|");
  for (const c of buyerCase.invoices) {
    lines.push(
      `| ${c.invoice.invoiceNumber} | ${c.invoice.status} | ${c.clock.value.baseDate} (${c.clock.value.baseSource}) | ${c.clock.value.appointedDueDate} | ${c.clock.value.daysOverdue} | ${formatInrPaise(c.invoice.principalPaise)} | ${formatInrPaise(c.interest.value.totalPaidPaise)} | ${formatInrPaise(c.interest.value.interestPaise)} | ${formatInrPaise(c.interest.value.totalDuePaise)} |`,
    );
  }
  lines.push("");

  for (const c of buyerCase.invoices) {
    if (c.invoice.status !== "confirmed") continue;
    lines.push(`### Invoice ${c.invoice.invoiceNumber}`);
    lines.push(`- **Clock Formula:** \`${c.clock.formula}\``);
    lines.push(`- **Interest Formula:** \`${c.interest.formula}\``);
    if (c.payments.length > 0) {
      lines.push("- **Recorded Payments:**");
      for (const p of c.payments) {
        lines.push(`  - ${formatDateDisplay(p.paidDate)}: ${formatInrPaise(p.amountPaise)}${p.reference ? ` (Ref: ${p.reference})` : ""}`);
      }
    }
    if (c.interest.value.periods.length > 0) {
      lines.push("- **Month-by-Month Interest Audit:**");
      lines.push("");
      lines.push("  | From | To | Days | Type | Opening | Interest | Closing |");
      lines.push("  |---|---|---:|---|---:|---:|---:|");
      for (const row of c.interest.value.periods) {
        lines.push(
          `  | ${row.from} | ${row.to} | ${row.days} | ${row.kind === "full_month_compound" ? "Compound" : "Partial"} | ${formatInrPaise(row.openingPaise)} | ${formatInrPaise(row.interestPaise)} | ${formatInrPaise(row.closingPaise)} |`,
        );
      }
    }
    lines.push("");
  }

  if (buyerCase.gaps.length > 0) {
    lines.push("## 4. Evidence Gaps & Alerts");
    for (const g of buyerCase.gaps) {
      lines.push(`- **[${g.severity.toUpperCase()}]** ${g.message}`);
    }
    lines.push("");
  }

  if (buyerCase.unverifiedNotes.length > 0) {
    lines.push("## 5. Statutory Assumptions Marked UNVERIFIED");
    for (const n of buyerCase.unverifiedNotes) {
      lines.push(`- ${n}`);
    }
    lines.push("");
  }

  lines.push("---");
  lines.push(`*${LEGAL_DISCLAIMER}*`);
  return lines.join("\n");
}
