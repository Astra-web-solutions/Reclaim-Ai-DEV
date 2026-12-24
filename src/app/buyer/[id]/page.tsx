"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  Check,
  Download,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  Printer,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { LEGAL_DISCLAIMER } from "@/engine/constants";
import { buildMsefcCaseMarkdown } from "@/engine/documents";
import { formatDateDisplay, formatInrPaise, parseRupeesToPaise } from "@/engine/format";
import { PaymentInputSchema } from "@/lib/schemas";
import { ProvenanceBadge, StageBadge } from "@/components/ProvenanceBadge";
import { useReclaim } from "@/components/ReclaimProvider";
import { uid } from "@/lib/store";

interface DraftResponse {
  source: "ai" | "fallback";
  label: string;
  subject: string;
  body: string;
  guard: {
    passed: boolean;
    checkedTokens: string[];
    unverifiedTokens: string[];
  };
  model?: string;
}

const FACTOR_COLORS: Record<string, string> = {
  outstanding: "bg-[#059669]",
  age: "bg-[#10b981]",
  interest: "bg-[#34d399]",
  exposure: "bg-[#d97706]",
  gap_or_risk: "bg-[#64748b]",
};

export default function BuyerCasePage() {
  const params = useParams<{ id: string }>();
  const buyerId = params?.id ?? "";
  const {
    hydrated,
    asOf,
    state,
    getCaseById,
    confirmInvoice,
    deleteInvoice,
    addPayment,
    deletePayment,
    markChecklist,
  } = useReclaim();

  const buyerCase = useMemo(() => getCaseById(buyerId), [getCaseById, buyerId]);

  // Payment form
  const [payInvoiceId, setPayInvoiceId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payDate, setPayDate] = useState(asOf);
  const [payError, setPayError] = useState<string | null>(null);

  // Personalized Email / WhatsApp drafter
  const [channel, setChannel] = useState<"email" | "whatsapp">("email");
  const [customNote, setCustomNote] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [draft, setDraft] = useState<DraftResponse | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [reviewed, setReviewed] = useState(false);

  if (!hydrated) {
    return <div className="py-16 text-center text-sm text-[#64748b]">Loading case file…</div>;
  }

  if (!buyerCase) {
    return (
      <div className="rounded-lg border border-[#e2e8f0] bg-white p-8 text-center">
        <p className="text-sm font-medium text-[#334155]">Buyer case file not found.</p>
        <Link
          href="/dashboard"
          className="mt-3 inline-block text-sm font-semibold text-[#047857] hover:underline"
        >
          ← Back to dashboard
        </Link>
      </div>
    );
  }

  const confirmedInvoices = buyerCase.invoices.filter((c) => c.invoice.status === "confirmed");
  const defaultPayInvId = payInvoiceId || confirmedInvoices[0]?.invoice.id || "";

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setPayError(null);
    if (!defaultPayInvId) {
      setPayError("No confirmed invoice available.");
      return;
    }
    const amountPaise = parseRupeesToPaise(payAmount);
    if (amountPaise === null || amountPaise <= 0) {
      setPayError("Enter a valid payment amount in rupees with up to 2 decimal places (> 0).");
      return;
    }
    const parsed = PaymentInputSchema.safeParse({
      invoiceId: defaultPayInvId,
      buyerId: buyerCase.buyer.id,
      amountRupees: Number(payAmount),
      paidDate: payDate,
    });
    if (!parsed.success) {
      setPayError(parsed.error.issues[0]?.message ?? "Check payment date and amount.");
      return;
    }
    addPayment({
      id: uid("pay"),
      invoiceId: parsed.data.invoiceId,
      buyerId: parsed.data.buyerId,
      amountPaise,
      paidDate: parsed.data.paidDate,
      provenance: "manual",
      createdAt: asOf,
    });
    setPayAmount("");
  };

  const handleGenerateDraft = async () => {
    if (buyerCase.outstandingPrincipalPaise <= 0 || buyerCase.stage === 0) {
      setDraftError("No overdue confirmed invoices to draft a follow-up for.");
      return;
    }
    setDrafting(true);
    setDraftError(null);
    setReviewed(false);
    try {
      const overdueComps = confirmedInvoices.filter(
        (c) => c.interest.value.principalRemainingPaise > 0,
      );
      const invoiceNumbers = overdueComps.map((c) => c.invoice.invoiceNumber).join(", ");

      const hasWritten = overdueComps.some((c) => c.invoice.hasWrittenAgreement);
      const creditTermsSummary = hasWritten
        ? `written agreement (${overdueComps.find((c) => c.invoice.hasWrittenAgreement)?.clock.value.creditDaysApplied ?? 30}-day credit clock)`
        : "15-day statutory MSMED clock (no written agreement)";

      const allPayments = overdueComps
        .flatMap((c) => c.payments)
        .sort((a, b) => b.paidDate.localeCompare(a.paidDate));
      const lastPayment = allPayments[0];
      const hasMissingAcceptanceProof = overdueComps.some((c) => !c.invoice.acceptanceDate);

      const res = await fetch("/api/drafts/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buyerName: buyerCase.buyer.name,
          supplierName: state.profile.name,
          stage: buyerCase.stage,
          channel,
          totalDueFormatted: formatInrPaise(buyerCase.totalDuePaise),
          principalFormatted: formatInrPaise(buyerCase.outstandingPrincipalPaise),
          interestFormatted: formatInrPaise(buyerCase.totalInterestPaise),
          appointedDueDateDisplay: formatDateDisplay(buyerCase.earliestDueDate),
          daysOverdue: buyerCase.maxDaysOverdue,
          invoiceNumbers: invoiceNumbers || "N/A",
          invoiceCount: overdueComps.length || 1,
          creditTermsSummary,
          partialPaidFormatted:
            buyerCase.totalPaidPaise > 0 ? formatInrPaise(buyerCase.totalPaidPaise) : "",
          lastPaymentDateDisplay: lastPayment ? formatDateDisplay(lastPayment.paidDate) : "",
          hasMissingAcceptanceProof,
          isUnresponsive: Boolean(buyerCase.buyer.unresponsive),
          customNote: customNote.trim(),
          hasExposure43Bh: buyerCase.hasExposure43Bh,
          asOfDisplay: formatDateDisplay(asOf),
        }),
      });
      const data = (await res.json()) as DraftResponse;
      if (!res.ok) {
        setDraftError("Could not generate follow-up draft.");
        return;
      }
      setDraft(data);
      markChecklist("draftedEmail");
    } catch {
      setDraftError("Network error while generating draft.");
    } finally {
      setDrafting(false);
    }
  };

  const mailtoHref = draft
    ? `mailto:${encodeURIComponent(buyerCase.buyer.email)}?subject=${encodeURIComponent(
        draft.subject,
      )}&body=${encodeURIComponent(draft.body)}`
    : "#";

  const cleanPhone = buyerCase.buyer.phone.replace(/[^\d]/g, "");
  const waHref = draft
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(draft.body)}`
    : "#";

  const scoreFormula = buyerCase.priorityFactors.map((f) => f.score).join(" + ");

  const handleDownloadMsefc = () => {
    const md = buildMsefcCaseMarkdown(buyerCase, state.profile);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = buyerCase.buyer.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
    a.href = url;
    a.download = `msefc-case-summary-${slug}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1180px] space-y-6">
      {/* Top sub-nav */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium text-[#475569] hover:bg-[#f1f5f9] hover:text-[#0f172a]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <span className="hidden text-[12px] text-[#64748b] sm:inline">
            Updated {formatDateDisplay(asOf)} (IST)
          </span>
          <button
            onClick={handleDownloadMsefc}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#a7f3d0] bg-[#ecfdf5] px-3 py-1.5 text-[13px] font-semibold text-[#047857] hover:bg-[#d1fae5]"
          >
            <Download className="h-4 w-4" />
            MSEFC Summary (.md)
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#cbd5e1] bg-white px-3 py-1.5 text-[13px] font-medium text-[#0f172a] hover:bg-[#f8fafc]"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
        </div>
      </div>

      {/* Buyer Header Card */}
      <section className="space-y-5 rounded-lg border border-[#e2e8f0] bg-white p-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
          <div className="space-y-3">
            <span className="text-[12px] font-medium text-[#64748b]">Buyer case file</span>
            <h1 className="text-[26px] font-semibold leading-tight text-[#0f172a]">
              {buyerCase.buyer.name}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <StageBadge stage={buyerCase.stage} label={buyerCase.stageLabel} />
              <ProvenanceBadge type={buyerCase.buyer.provenance} />
              <span className="text-[12px] text-[#64748b]">{buyerCase.buyer.email}</span>
            </div>

            {/* Stacked Priority Bar */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-baseline gap-2">
                <span className="text-[13px] font-medium text-[#475569]">Priority score</span>
                <span className="font-mono text-[22px] font-semibold text-[#0f172a] tabular-nums">
                  {buyerCase.priorityScore}
                </span>
                <span className="font-mono text-[13px] text-[#64748b]">/100</span>
              </div>
              <div className="flex h-2 w-full max-w-xs overflow-hidden rounded bg-[#f1f5f9]">
                {buyerCase.priorityFactors.map((f) => (
                  <div
                    key={f.key}
                    style={{ width: `${Math.max(0, f.score)}%` }}
                    className={FACTOR_COLORS[f.key] ?? "bg-[#64748b]"}
                  />
                ))}
              </div>
              <span className="block font-mono text-[12px] text-[#64748b] tabular-nums">
                {scoreFormula} = {buyerCase.priorityScore}
              </span>
            </div>
          </div>

          {/* Mint Total Confirmed Due Card */}
          <div className="min-w-[280px] space-y-2 rounded-lg border border-[#a7f3d0] bg-[#ecfdf5] p-5">
            <span className="block text-[13px] font-medium text-[#047857]">
              Total confirmed due
            </span>
            <span className="block font-mono text-[28px] font-semibold leading-tight text-[#0f172a] tabular-nums">
              {formatInrPaise(buyerCase.totalDuePaise)}
            </span>
            <div className="space-y-1 border-t border-[#a7f3d0] pt-2 text-[12px]">
              <div className="flex justify-between">
                <span className="text-[#475569]">Principal outstanding</span>
                <span className="font-mono font-medium text-[#0f172a] tabular-nums">
                  {formatInrPaise(buyerCase.outstandingPrincipalPaise)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#475569]">Sec 16 interest accrued</span>
                <span className="font-mono font-medium text-[#0f172a] tabular-nums">
                  {formatInrPaise(buyerCase.totalInterestPaise)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#475569]">As of</span>
                <span className="font-mono text-[#0f172a]">{formatDateDisplay(asOf)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Recommended Next Action Banner (Rule-Based) */}
        <div
          className={`flex flex-col gap-1 rounded-md border px-4 py-3 text-[13px] sm:flex-row sm:items-center sm:justify-between ${
            buyerCase.recommendation.tone === "soft"
              ? "border-[#bae6fd] bg-[#f0f9ff] text-[#0c4a6e]"
              : buyerCase.recommendation.tone === "escalate"
                ? "border-[#fecdd3] bg-[#fff1f2] text-[#9f1239]"
                : buyerCase.recommendation.tone === "urgent" || buyerCase.recommendation.tone === "firm"
                  ? "border-[#fde68a] bg-[#fffbeb] text-[#92400e]"
                  : "border-[#e2e8f0] bg-[#f8fafc] text-[#334155]"
          }`}
        >
          <div>
            <p className="font-semibold">Recommended Action: {buyerCase.recommendation.headline}</p>
            <p className="mt-0.5 text-[12px] opacity-90">{buyerCase.recommendation.guidance}</p>
          </div>
          {buyerCase.nextFyEndDate && (
            <span className="shrink-0 rounded bg-white/70 px-2.5 py-1 font-mono text-[11px] font-medium">
              Next FY end: {formatDateDisplay(buyerCase.nextFyEndDate)}
            </span>
          )}
        </div>

        {/* 43B(h) Banner */}
        {buyerCase.hasExposure43Bh && (
          <div className="flex items-start gap-3 rounded-md border border-[#fcd34d] bg-[#fffbeb] px-4 py-3 text-[13px] text-[#92400e]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#d97706]" />
            <div>
              <p className="font-semibold">Sec 43B(h) / Sec 37(2)(g) Tax Deferral Flag</p>
              <p className="mt-0.5">
                Payments to an MSE supplier beyond appointed due date may defer the buyer&apos;s tax
                deduction to the year of payment. <em>Flag only — not a tax bill. Confirm with your CA.</em>
              </p>
            </div>
          </div>
        )}
      </section>

      {/* 5 Priority Factor Breakdown Cards */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {buyerCase.priorityFactors.map((f) => {
          const pct = Math.min(100, Math.round((f.score / Math.max(1, f.maxScore)) * 100));
          const isFlag = f.key === "exposure" && f.score > 0;
          return (
            <div
              key={f.key}
              className={`space-y-2 rounded-lg border p-4 ${
                isFlag ? "border-[#fcd34d] bg-[#fffbeb]" : "border-[#e2e8f0] bg-white"
              }`}
            >
              <span className={`block text-[12px] font-medium ${isFlag ? "text-[#92400e]" : "text-[#64748b]"}`}>
                {f.label}
              </span>
              <div className="flex items-baseline gap-1 font-mono tabular-nums">
                <span className="text-[20px] font-semibold text-[#0f172a]">{f.score}</span>
                <span className={`text-[12px] ${isFlag ? "text-[#b45309]" : "text-[#94a3b8]"}`}>
                  /{f.maxScore}
                </span>
              </div>
              <div className={`h-1 w-full rounded ${isFlag ? "bg-[#fde68a]" : "bg-[#f1f5f9]"}`}>
                <div
                  style={{ width: `${pct}%` }}
                  className={`h-full rounded ${FACTOR_COLORS[f.key] ?? "bg-[#64748b]"}`}
                />
              </div>
              <span className={`block text-[11px] ${isFlag ? "text-[#92400e]" : "text-[#64748b]"}`}>
                {f.detail}
              </span>
            </div>
          );
        })}
      </section>

      {/* 2-Column Main Split: Left Invoices & Payments | Right Grounded AI Drafter */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Left Column */}
        <div className="min-w-0 flex-1 space-y-5">
          {buyerCase.invoices.map((comp) => {
            const { invoice, clock, interest, payments, gaps } = comp;
            return (
              <section
                key={invoice.id}
                className="space-y-4 rounded-lg border border-[#e2e8f0] bg-white p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="block text-[12px] text-[#64748b]">Invoice</span>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[18px] font-semibold text-[#0f172a]">
                        {invoice.invoiceNumber}
                      </span>
                      <ProvenanceBadge type={invoice.provenance} />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {invoice.status === "unconfirmed" ? (
                      <button
                        onClick={() => confirmInvoice(invoice.id)}
                        className="inline-flex items-center gap-1 rounded-md bg-[#059669] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#047857]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Confirm Invoice
                      </button>
                    ) : payments.length > 0 && interest.value.principalRemainingPaise > 0 ? (
                      <span className="rounded-md border border-[#fcd34d] bg-[#fffbeb] px-2 py-1 text-[11px] font-semibold text-[#b45309]">
                        Partially paid
                      </span>
                    ) : null}
                    <button
                      onClick={() => {
                        if (confirm(`Delete invoice ${invoice.invoiceNumber}?`)) {
                          deleteInvoice(invoice.id);
                        }
                      }}
                      title="Delete invoice"
                      className="rounded-md p-1.5 text-[#94a3b8] hover:bg-[#fff1f2] hover:text-[#be123c]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <span className="block text-[12px] text-[#64748b]">Original principal</span>
                    <span className="font-mono text-[15px] font-semibold text-[#0f172a] tabular-nums">
                      {formatInrPaise(invoice.principalPaise)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[12px] text-[#64748b]">Appointed due date</span>
                    <span className="font-mono text-[15px] font-semibold text-[#0f172a]">
                      {formatDateDisplay(clock.value.appointedDueDate)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[12px] text-[#64748b]">Sec 16 interest</span>
                    <span className="font-mono text-[15px] font-semibold text-[#0284c7] tabular-nums">
                      {formatInrPaise(interest.value.interestPaise)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[12px] text-[#64748b]">Remaining balance</span>
                    <span className="font-mono text-[15px] font-semibold text-[#047857] tabular-nums">
                      {formatInrPaise(interest.value.totalDuePaise)}
                    </span>
                  </div>
                </div>

                {/* Sky-blue Engine Workings */}
                <div className="space-y-2.5 rounded-md border border-[#bae6fd] bg-[#f0f9ff] p-4">
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-[#0369a1]">
                    <Calculator className="h-4 w-4 text-[#0284c7]" />
                    Engine workings
                  </div>
                  <div className="space-y-1 text-[12px] text-[#0c4a6e]">
                    <p className="font-semibold text-[#0369a1]">Clock (Sec 15)</p>
                    <p className="font-mono break-all">{clock.formula}</p>
                  </div>
                  <div className="space-y-1 text-[12px] text-[#0c4a6e]">
                    <p className="font-semibold text-[#0369a1]">
                      Compound interest (Sec 16, monthly rests)
                    </p>
                    <p className="font-mono break-all">{interest.formula}</p>
                  </div>
                  <p className="border-t border-[#bae6fd] pt-2 text-[11px] font-medium text-[#0369a1]">
                    {LEGAL_DISCLAIMER}
                  </p>
                </div>

                {/* Month-by-Month Interest Audit Table */}
                {interest.value.periods.length > 0 && (
                  <details className="rounded-md border border-[#e2e8f0] bg-white">
                    <summary className="cursor-pointer select-none px-4 py-2.5 text-[12px] font-semibold text-[#0f172a] hover:bg-[#f8fafc]">
                      Month-by-Month Interest Audit Table ({interest.value.periods.length} period
                      {interest.value.periods.length === 1 ? "" : "s"})
                    </summary>
                    <div className="overflow-x-auto border-t border-[#e2e8f0]">
                      <table className="w-full text-left text-[12px]">
                        <thead className="bg-[#f8fafc] text-[11px] font-semibold text-[#64748b]">
                          <tr>
                            <th className="px-3 py-2">From</th>
                            <th className="px-3 py-2">To</th>
                            <th className="px-3 py-2 text-right">Days</th>
                            <th className="px-3 py-2">Type</th>
                            <th className="px-3 py-2 text-right">Opening</th>
                            <th className="px-3 py-2 text-right">Interest</th>
                            <th className="px-3 py-2 text-right">Closing</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#f1f5f9] font-mono tabular-nums">
                          {interest.value.periods.map((row, idx) => (
                            <tr key={`${row.from}-${row.to}-${idx}`}>
                              <td className="whitespace-nowrap px-3 py-2 text-[#334155]">{row.from}</td>
                              <td className="whitespace-nowrap px-3 py-2 text-[#334155]">{row.to}</td>
                              <td className="px-3 py-2 text-right text-[#475569]">{row.days}</td>
                              <td className="px-3 py-2 font-sans text-[11px] text-[#475569]">
                                {row.kind === "full_month_compound" ? "Compound" : "Partial"}
                              </td>
                              <td className="whitespace-nowrap px-3 py-2 text-right">
                                {formatInrPaise(row.openingPaise)}
                              </td>
                              <td className="whitespace-nowrap px-3 py-2 text-right text-[#047857]">
                                {formatInrPaise(row.interestPaise)}
                              </td>
                              <td className="whitespace-nowrap px-3 py-2 text-right font-semibold">
                                {formatInrPaise(row.closingPaise)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                )}

                {/* Gaps */}
                {gaps.length > 0 && (
                  <div className="space-y-2">
                    {gaps.map((g, i) => (
                      <div
                        key={`${g.code}-${i}`}
                        className={`flex items-start gap-2 rounded-md border px-3 py-2 text-[12px] ${
                          g.severity === "block"
                            ? "border-[#fecaca] bg-[#fef2f2] text-[#991b1b]"
                            : g.severity === "warn"
                              ? "border-[#fde68a] bg-[#fffbeb] text-[#92400e]"
                              : "border-[#e2e8f0] bg-[#f8fafc] text-[#475569]"
                        }`}
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{g.message}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Payment History */}
                {payments.length > 0 && (
                  <div className="space-y-2">
                    <span className="block text-[13px] font-semibold text-[#0f172a]">
                      Payment history
                    </span>
                    <div className="overflow-hidden rounded-md border border-[#e2e8f0]">
                      {payments.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between border-b border-[#e2e8f0] px-4 py-2.5 last:border-b-0"
                        >
                          <div>
                            <span className="block text-[13px] font-medium text-[#0f172a]">
                              Payment recorded
                            </span>
                            <span className="font-mono text-[11px] text-[#64748b]">
                              {formatDateDisplay(p.paidDate)}
                              {p.reference ? ` · ${p.reference}` : ""}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[13px] font-semibold text-[#047857] tabular-nums">
                              −{formatInrPaise(p.amountPaise)}
                            </span>
                            <button
                              onClick={() => deletePayment(p.id)}
                              className="text-[#94a3b8] hover:text-[#be123c]"
                              title="Remove payment"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                      <div className="flex items-center justify-between bg-[#f8fafc] px-4 py-2.5 text-[13px]">
                        <span className="font-medium text-[#475569]">Principal remaining</span>
                        <span className="font-mono font-semibold text-[#0f172a] tabular-nums">
                          {formatInrPaise(interest.value.principalRemainingPaise)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            );
          })}

          {/* Record Full / Partial Payment */}
          <section className="no-print space-y-3 rounded-lg border border-[#e2e8f0] bg-white p-5">
            <h2 className="text-[14px] font-semibold text-[#0f172a]">
              Record Full / Partial Payment
            </h2>
            <form
              onSubmit={handleRecordPayment}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="flex-1 space-y-1">
                <label className="text-[12px] font-medium text-[#475569]">Invoice</label>
                <select
                  value={defaultPayInvId}
                  onChange={(e) => setPayInvoiceId(e.target.value)}
                  className="h-10 w-full rounded-md border border-[#cbd5e1] bg-white px-3 font-mono text-[13px]"
                >
                  {confirmedInvoices.map((c) => (
                    <option key={c.invoice.id} value={c.invoice.id}>
                      {c.invoice.invoiceNumber}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1 sm:w-36">
                <label className="text-[12px] font-medium text-[#475569]">Amount (INR)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  placeholder="0"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="h-10 w-full rounded-md border border-[#cbd5e1] px-3 font-mono text-[13px] focus:border-[#059669] focus:outline-none"
                />
              </div>
              <div className="space-y-1 sm:w-40">
                <label className="text-[12px] font-medium text-[#475569]">Payment date</label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="h-10 w-full rounded-md border border-[#cbd5e1] px-3 font-mono text-[13px] focus:border-[#059669] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={confirmedInvoices.length === 0}
                className="h-10 shrink-0 rounded-md bg-[#059669] px-4 text-[13px] font-semibold text-white transition hover:bg-[#047857] disabled:opacity-50"
              >
                Record Payment
              </button>
            </form>
            {payError && <p className="text-[12px] text-[#be123c]">{payError}</p>}
          </section>
        </div>

        {/* Right Sticky Column: Grounded AI Follow-Up Drafter */}
        <aside className="no-print w-full shrink-0 space-y-4 rounded-lg border border-[#ddd6fe] bg-white p-6 lg:sticky lg:top-20 lg:w-[440px]">
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#f5f3ff] text-[#7c3aed]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-[16px] font-semibold text-[#0f172a]">
                Grounded Follow-Up Drafter (No Auto-Send)
              </h2>
              <p className="text-[12px] text-[#64748b]">
                Drafts use only figures from this case file. You send it yourself. {LEGAL_DISCLAIMER}
              </p>
            </div>
          </div>

          {/* Segmented Toggle */}
          <div className="flex rounded-md bg-[#f1f5f9] p-1">
            <button
              type="button"
              onClick={() => setChannel("email")}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-2 text-[13px] font-semibold transition ${
                channel === "email"
                  ? "bg-white text-[#0f172a] shadow-sm"
                  : "text-[#64748b] hover:text-[#0f172a]"
              }`}
            >
              <Mail className="h-3.5 w-3.5" />
              Email
            </button>
            <button
              type="button"
              onClick={() => setChannel("whatsapp")}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-2 text-[13px] font-semibold transition ${
                channel === "whatsapp"
                  ? "bg-white text-[#0f172a] shadow-sm"
                  : "text-[#64748b] hover:text-[#0f172a]"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              WhatsApp
            </button>
          </div>

          {/* Personalization Note */}
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[#475569]">Personalization note</label>
            <textarea
              rows={2}
              maxLength={300}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="e.g. Long-standing partner — keep warm and mention year-end books closure"
              className="w-full resize-none rounded-md border border-[#cbd5e1] px-3 py-2 text-[13px] text-[#0f172a] focus:border-[#7c3aed] focus:outline-none"
            />
          </div>

          <button
            onClick={() => void handleGenerateDraft()}
            disabled={drafting || buyerCase.stage === 0}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#3a70ee] text-[13px] font-semibold text-white transition hover:bg-[#2559d6] disabled:opacity-50"
          >
            {drafting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Generate Stage {buyerCase.stage} Draft
          </button>

          {draftError && <p className="text-[12px] text-[#be123c]">{draftError}</p>}

          {draft && (
            <div className="space-y-3">
              <div
                className={`flex items-center gap-2 rounded-md border px-3 py-2 text-[12px] font-semibold ${
                  draft.guard.passed
                    ? "border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]"
                    : "border-[#fecdd3] bg-[#fff1f2] text-[#be123c]"
                }`}
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>
                  {draft.label} ({draft.guard.checkedTokens.length} tokens checked)
                </span>
              </div>

              <div className="overflow-hidden rounded-md border border-[#e2e8f0]">
                {channel === "email" && (
                  <div className="border-b border-[#e2e8f0] bg-[#f8fafc] px-4 py-2.5">
                    <span className="block text-[11px] font-medium text-[#64748b]">Subject</span>
                    <span className="text-[13px] font-semibold text-[#0f172a]">{draft.subject}</span>
                  </div>
                )}

                <div className="bg-white p-3">
                  <textarea
                    readOnly
                    rows={channel === "email" ? 10 : 7}
                    value={draft.body}
                    className="w-full resize-none text-[13px] leading-relaxed text-[#0f172a] focus:outline-none"
                  />
                </div>

                {draft.guard.checkedTokens.length > 0 && (
                  <div className="flex flex-wrap gap-1 border-t border-[#e2e8f0] bg-[#f8fafc] px-3 py-2">
                    {draft.guard.checkedTokens.map((tok, i) => (
                      <span
                        key={`${tok}-${i}`}
                        className="rounded bg-[#f0f9ff] px-1.5 py-0.5 font-mono text-[11px] text-[#0369a1]"
                      >
                        {tok} ✓
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-[#e2e8f0] bg-[#f8fafc] p-3 text-[12px] font-medium text-[#0f172a]">
                <input
                  type="checkbox"
                  checked={reviewed}
                  onChange={(e) => setReviewed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#cbd5e1] text-[#059669]"
                />
                <span>
                  I reviewed all amounts, dates, and tone (nothing sends automatically).
                </span>
              </label>

              {channel === "email" ? (
                <a
                  href={reviewed && draft.guard.passed ? mailtoHref : undefined}
                  onClick={(e) => {
                    if (!reviewed || !draft.guard.passed) e.preventDefault();
                  }}
                  className={`inline-flex h-10 w-full items-center justify-center gap-2 rounded-md text-[13px] font-semibold transition ${
                    reviewed && draft.guard.passed
                      ? "bg-[#059669] text-white hover:bg-[#047857]"
                      : "cursor-not-allowed border border-[#e2e8f0] bg-[#f1f5f9] text-[#94a3b8]"
                  }`}
                >
                  {reviewed && draft.guard.passed ? <Mail className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  {!draft.guard.passed
                    ? "Open mailto: (blocked by guard)"
                    : reviewed
                      ? "Open mailto:"
                      : "Open mailto: (locked until reviewed)"}
                </a>
              ) : (
                <a
                  href={reviewed && draft.guard.passed ? waHref : undefined}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => {
                    if (!reviewed || !draft.guard.passed) e.preventDefault();
                  }}
                  className={`inline-flex h-10 w-full items-center justify-center gap-2 rounded-md text-[13px] font-semibold transition ${
                    reviewed && draft.guard.passed
                      ? "bg-[#059669] text-white hover:bg-[#047857]"
                      : "cursor-not-allowed border border-[#e2e8f0] bg-[#f1f5f9] text-[#94a3b8]"
                  }`}
                >
                  {reviewed && draft.guard.passed ? <MessageSquare className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  {!draft.guard.passed
                    ? "Open WhatsApp (blocked by guard)"
                    : reviewed
                      ? "Open WhatsApp"
                      : "Open WhatsApp (locked until reviewed)"}
                </a>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* UNVERIFIED Statutory Assumptions Grid */}
      {buyerCase.unverifiedNotes.length > 0 && (
        <section className="space-y-4 rounded-lg border border-[#fcd34d] bg-[#fffbeb] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#92400e]">
              <AlertTriangle className="h-4 w-4 text-[#d97706]" />
              Statutory Assumptions Marked UNVERIFIED
            </span>
            <span className="rounded-md border border-[#d97706] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#b45309]">
              {buyerCase.unverifiedNotes.length} assumptions need review
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {buyerCase.unverifiedNotes.map((n, i) => (
              <div
                key={i}
                className="rounded-md border border-[#fde68a] bg-white px-4 py-3 text-[12px] leading-relaxed text-[#475569]"
              >
                {n}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
