import { recommendAction } from "./actions";
import { computeClock, computeNextFyEnd } from "./clock";
import { BANK_RATE_BPS, SEC16_MULTIPLIER, STAGE_META } from "./constants";
import { check43Bh } from "./exposure";
import { detectGaps } from "./gaps";
import { computeSec16Interest } from "./interest";
import { scoreBuyer } from "./priority";
import { classifyStage } from "./stage";
import type {
  Buyer,
  BuyerCaseResult,
  EngineSettings,
  GapAlert,
  Invoice,
  InvoiceComputation,
  IsoDate,
  Payment,
  SupplierProfile,
} from "./types";

export * from "./types";
export * from "./constants";
export * from "./dates";
export * from "./clock";
export * from "./interest";
export * from "./exposure";
export * from "./stage";
export * from "./priority";
export * from "./gaps";
export * from "./actions";
export * from "./documents";
export * from "./csv";
export * from "./format";

export function computeBuyerCase(
  buyer: Buyer,
  allInvoices: Invoice[],
  allPayments: Payment[],
  profile: SupplierProfile,
  asOf: IsoDate,
  settings?: Partial<EngineSettings>,
): BuyerCaseResult {
  const bankRateBps = settings?.bankRateBps ?? BANK_RATE_BPS;
  const annualRateBps = bankRateBps * SEC16_MULTIPLIER;

  const buyerInvoices = allInvoices.filter((inv) => inv.buyerId === buyer.id);
  const confirmedInvoices = buyerInvoices.filter((inv) => inv.status === "confirmed");
  const unconfirmedCount = buyerInvoices.length - confirmedInvoices.length;
  const buyerPayments = allPayments.filter((p) => p.buyerId === buyer.id);

  const computations: InvoiceComputation[] = buyerInvoices.map((invoice) => {
    const invPayments = buyerPayments.filter((p) => p.invoiceId === invoice.id);
    const clock = computeClock(invoice, asOf);
    const interest = computeSec16Interest(
      invoice.principalPaise,
      invPayments,
      clock.value,
      asOf,
      annualRateBps,
    );
    const exposure43Bh = check43Bh(
      clock.value,
      interest.value.principalRemainingPaise,
      profile,
    );
    const gaps = detectGaps(invoice);

    return {
      invoice,
      payments: invPayments,
      clock,
      interest,
      exposure43Bh,
      gaps,
    };
  });

  // Strict confirm gate: ONLY confirmed invoices enter totals, stage, and priority!
  const confirmedComputations = computations.filter((c) => c.invoice.status === "confirmed");

  let totalPrincipalPaise = 0;
  let totalPaidPaise = 0;
  let outstandingPrincipalPaise = 0;
  let totalInterestPaise = 0;
  let maxDaysOverdue = 0;
  let earliestDueDate: IsoDate | null = null;
  let hasExposure43Bh = false;
  const unverifiedSet = new Set<string>();

  for (const c of confirmedComputations) {
    totalPrincipalPaise += c.invoice.principalPaise;
    totalPaidPaise += c.interest.value.totalPaidPaise;
    outstandingPrincipalPaise += c.interest.value.principalRemainingPaise;
    totalInterestPaise += c.interest.value.interestPaise;

    if (c.interest.value.principalRemainingPaise > 0 && !c.clock.value.blocked) {
      if (c.clock.value.daysOverdue > maxDaysOverdue) {
        maxDaysOverdue = c.clock.value.daysOverdue;
      }
      if (!earliestDueDate || c.clock.value.appointedDueDate < earliestDueDate) {
        earliestDueDate = c.clock.value.appointedDueDate;
      }
    }

    if (c.exposure43Bh.value) {
      hasExposure43Bh = true;
    }

    for (const n of c.clock.unverifiedNotes) unverifiedSet.add(n);
    for (const n of c.interest.unverifiedNotes) unverifiedSet.add(n);
    for (const n of c.exposure43Bh.unverifiedNotes) unverifiedSet.add(n);
  }

  const totalDuePaise = outstandingPrincipalPaise + totalInterestPaise;
  const confirmedGaps: GapAlert[] = confirmedComputations.flatMap((c) => c.gaps);
  const allGaps: GapAlert[] = computations.flatMap((c) => c.gaps);

  const stage =
    outstandingPrincipalPaise <= 0
      ? 0
      : classifyStage(maxDaysOverdue, Boolean(buyer.unresponsive));
  const stageMeta = STAGE_META[stage];

  const recommendation = recommendAction({
    stage,
    outstandingPrincipalPaise,
    confirmedComputations,
    allPayments: buyerPayments,
    gaps: confirmedGaps,
    hasExposure43Bh,
    unconfirmedCount,
    asOf,
  });

  const priority = scoreBuyer({
    outstandingPaise: outstandingPrincipalPaise,
    maxDaysOverdue,
    totalInterestPaise,
    hasExposure43Bh,
    gaps: confirmedGaps,
    unresponsive: buyer.unresponsive,
  });

  return {
    buyer,
    asOf,
    bankRateBps,
    invoiceCount: buyerInvoices.length,
    confirmedInvoiceCount: confirmedInvoices.length,
    unconfirmedInvoiceCount: unconfirmedCount,
    invoices: computations,
    totalPrincipalPaise,
    totalPaidPaise,
    outstandingPrincipalPaise,
    totalInterestPaise,
    totalDuePaise,
    maxDaysOverdue,
    earliestDueDate,
    nextFyEndDate: computeNextFyEnd(asOf),
    hasExposure43Bh,
    stage,
    stageLabel: stageMeta.label,
    stageAction: recommendation.headline,
    recommendation,
    priorityScore: priority.score,
    priorityFactors: priority.factors,
    priorityReason: priority.reason,
    gaps: allGaps,
    unverifiedNotes: Array.from(unverifiedSet),
  };
}

export function computeAllBuyerCases(
  buyers: Buyer[],
  invoices: Invoice[],
  payments: Payment[],
  profile: SupplierProfile,
  asOf: IsoDate,
  settings?: Partial<EngineSettings>,
): BuyerCaseResult[] {
  return buyers
    .map((buyer) => computeBuyerCase(buyer, invoices, payments, profile, asOf, settings))
    .sort((a, b) => {
      if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
      if (b.totalDuePaise !== a.totalDuePaise) return b.totalDuePaise - a.totalDuePaise;
      return b.maxDaysOverdue - a.maxDaysOverdue;
    });
}
