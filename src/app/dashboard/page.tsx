"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Cog,
  FilePlus2,
  Plus,
  RotateCw,
  Trash2,
  Users,
} from "lucide-react";
import { formatDateDisplay, formatInrCompactPaise, formatInrPaise } from "@/engine/format";
import { ProvenanceBadge, StageBadge } from "@/components/ProvenanceBadge";
import { useReclaim } from "@/components/ReclaimProvider";
import { BuyerInputSchema } from "@/lib/schemas";
import type { RbiRatePayload } from "@/lib/rbi-rates";
import { uid } from "@/lib/store";

export default function DashboardPage() {
  const {
    hydrated,
    asOf,
    bankRateBps,
    state,
    cases,
    loadSampleData,
    resetDemo,
    addBuyer,
    deleteBuyer,
  } = useReclaim();

  const [showAddBuyer, setShowAddBuyer] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [gstin, setGstin] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [liveRbi, setLiveRbi] = useState<RbiRatePayload | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/rates/rbi")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: RbiRatePayload | null) => {
        if (active && data) setLiveRbi(data);
      })
      .catch(() => {
        // Keep silent; default cached rate remains displayed
      });
    return () => {
      active = false;
    };
  }, []);

  const totals = useMemo(() => {
    let overduePrincipal = 0;
    let overdueInvoiceCount = 0;
    let totalInterest = 0;
    let totalDue = 0;
    let flagged43BhCount = 0;
    let unconfirmedCount = 0;

    for (const c of cases) {
      if (c.maxDaysOverdue > 0 && c.outstandingPrincipalPaise > 0) {
        overduePrincipal += c.outstandingPrincipalPaise;
      }
      overdueInvoiceCount += c.invoices.filter(
        (i) => i.invoice.status === "confirmed" && i.clock.value.daysOverdue > 0,
      ).length;
      totalInterest += c.totalInterestPaise;
      totalDue += c.totalDuePaise;
      if (c.hasExposure43Bh) flagged43BhCount += 1;
      unconfirmedCount += c.unconfirmedInvoiceCount;
    }
    return {
      overduePrincipal,
      overdueInvoiceCount,
      totalInterest,
      totalDue,
      flagged43BhCount,
      unconfirmedCount,
    };
  }, [cases]);

  const checklistItems = [
    { done: state.checklist.loadedSample, label: "Load sample data", tag: null },
    { done: state.checklist.uploadedInvoice, label: "Extract invoice", tag: "AI" },
    { done: state.checklist.confirmedInvoice, label: "Confirm gate", tag: null },
    { done: state.checklist.recordedPayment, label: "Record payment", tag: null },
    { done: state.checklist.draftedEmail, label: "Guard email draft", tag: null },
  ];
  const doneCount = checklistItems.filter((i) => i.done).length;

  const handleCreateBuyer = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = BuyerInputSchema.safeParse({ name, email, phone, gstin });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Please check buyer fields.");
      return;
    }
    addBuyer({
      id: uid("buyer"),
      name: parsed.data.name,
      email: parsed.data.email || "accounts@example.invalid",
      phone: parsed.data.phone ?? "",
      gstin: parsed.data.gstin || undefined,
      provenance: "manual",
      createdAt: asOf,
    });
    setName("");
    setEmail("");
    setPhone("");
    setGstin("");
    setShowAddBuyer(false);
  };

  if (!hydrated) {
    return <div className="py-16 text-center text-sm text-[#64748b]">Loading workspace…</div>;
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[26px] font-semibold leading-tight tracking-tight text-[#0f172a]">
              Recovery Dashboard
            </h1>
            <span className="inline-flex items-center gap-1 rounded-md border border-[#bae6fd] bg-[#f0f9ff] px-2 py-0.5 text-[11px] font-semibold text-[#0369a1]">
              <Cog className="h-3 w-3 text-[#0284c7]" />
              Engine
            </span>
            {liveRbi && (
              <Link
                href="/settings"
                title={liveRbi.note}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition hover:opacity-85 ${
                  liveRbi.source === "live"
                    ? "border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]"
                    : "border-[#fde68a] bg-[#fffbeb] text-[#92400e]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    liveRbi.source === "live" ? "bg-[#059669]" : "bg-[#d97706]"
                  }`}
                />
                {liveRbi.source === "live"
                  ? `Live RBI ${liveRbi.bankRatePercent}%`
                  : `Cached RBI ${liveRbi.bankRatePercent}%`}
              </Link>
            )}
          </div>
          <p className="font-mono text-[13px] text-[#64748b] tabular-nums">
            Computed live in whole integer paise · RBI bank rate {(bankRateBps / 100).toFixed(2)}% (3× ={" "}
            {((bankRateBps * 3) / 100).toFixed(2)}% p.a.)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowAddBuyer((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#cbd5e1] bg-white px-3 py-2 text-[13px] font-medium text-[#0f172a] transition hover:bg-[#f8fafc]"
          >
            <Plus className="h-3.5 w-3.5 text-[#334155]" />
            Add Buyer
          </button>
          <button
            onClick={loadSampleData}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#cbd5e1] bg-white px-3 py-2 text-[13px] font-medium text-[#0f172a] transition hover:bg-[#f8fafc]"
          >
            <RotateCw className="h-3.5 w-3.5 text-[#334155]" />
            {state.sampleLoaded ? "Reload Sample Data" : "Load Sample Data"}
          </button>
          <button
            onClick={resetDemo}
            className="inline-flex items-center rounded-md border border-[#fecdd3] bg-white px-3 py-2 text-[13px] font-medium text-[#be123c] transition hover:bg-[#fff1f2]"
          >
            Reset Demo
          </button>
        </div>
      </div>

      {/* Inline Add Buyer form */}
      {showAddBuyer && (
        <form
          onSubmit={handleCreateBuyer}
          className="rounded-lg border border-[#e2e8f0] bg-white p-5 shadow-sm"
        >
          <h2 className="text-[14px] font-semibold text-[#0f172a]">New Buyer</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <input
              required
              placeholder="Buyer company name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-md border border-[#cbd5e1] px-3 py-2 text-[13px] focus:border-[#059669] focus:outline-none"
            />
            <input
              type="email"
              placeholder="Accounts email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-md border border-[#cbd5e1] px-3 py-2 text-[13px] focus:border-[#059669] focus:outline-none"
            />
            <input
              placeholder="Phone (+91 ...)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="rounded-md border border-[#cbd5e1] px-3 py-2 text-[13px] focus:border-[#059669] focus:outline-none"
            />
            <input
              placeholder="GSTIN (optional)"
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
              className="rounded-md border border-[#cbd5e1] px-3 py-2 text-[13px] focus:border-[#059669] focus:outline-none"
            />
          </div>
          {formError && <p className="mt-2 text-xs text-[#be123c]">{formError}</p>}
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddBuyer(false)}
              className="rounded-md px-3 py-1.5 text-[12px] font-medium text-[#64748b] hover:bg-[#f1f5f9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#0f172a] px-4 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1e293b]"
            >
              Save Buyer
            </button>
          </div>
        </form>
      )}

      {/* Demo Checklist Stepper */}
      <div className="flex flex-col items-start gap-3 rounded-lg border border-[#e2e8f0] bg-white px-4 py-2.5 sm:flex-row sm:items-center">
        <span className="shrink-0 text-[12px] font-semibold text-[#475569]">
          Demo checklist · {doneCount} of 5
        </span>
        <div className="flex w-full items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {checklistItems.map((item, idx) => (
            <React.Fragment key={item.label}>
              <div
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-[12px] font-medium ${
                  item.done
                    ? "border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]"
                    : "border-[#e2e8f0] bg-white text-[#334155]"
                }`}
              >
                {item.done ? (
                  <Check className="h-3 w-3 text-[#059669]" />
                ) : (
                  <span className="h-3 w-3 rounded-full border border-[#94a3b8]" />
                )}
                <span>{item.label}</span>
                {item.tag && (
                  <span className="rounded bg-[#f5f3ff] px-1 text-[10px] font-semibold text-[#6d28d9]">
                    {item.tag}
                  </span>
                )}
              </div>
              {idx < checklistItems.length - 1 && (
                <span className="h-px w-4 shrink-0 bg-[#cbd5e1]" />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-5 py-4">
          <span className="text-[12px] font-medium text-[#64748b]">Overdue Principal</span>
          <span className="font-mono text-[26px] font-semibold leading-tight text-[#0f172a] tabular-nums">
            {formatInrCompactPaise(totals.overduePrincipal)}
          </span>
          <span className="text-[12px] text-[#64748b]">
            {cases.length} buyer(s) · {totals.overdueInvoiceCount} overdue invoice(s)
          </span>
        </div>

        <div className="flex flex-col gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-5 py-4">
          <span className="text-[12px] font-medium text-[#64748b]">
            Sec 16 Interest @ {((bankRateBps * 3) / 100).toFixed(2)}% p.a.
          </span>
          <span className="font-mono text-[26px] font-semibold leading-tight text-[#047857] tabular-nums">
            {formatInrCompactPaise(totals.totalInterest)}
          </span>
          <span className="text-[12px] text-[#64748b] tabular-nums">
            {formatInrPaise(totals.totalInterest)} · compounded monthly
          </span>
        </div>

        <div className="flex flex-col gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-5 py-4">
          <span className="text-[12px] font-medium text-[#64748b]">Total Confirmed Due</span>
          <span className="font-mono text-[26px] font-semibold leading-tight text-[#0f172a] tabular-nums">
            {formatInrCompactPaise(totals.totalDue)}
          </span>
          <span className="text-[12px] text-[#64748b]">
            {totals.unconfirmedCount > 0
              ? `${totals.unconfirmedCount} unconfirmed excluded`
              : "All active invoices confirmed"}
          </span>
        </div>

        <div className="flex flex-col gap-1.5 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-5 py-4">
          <span className="text-[12px] font-medium text-[#92400e]">
            Sec 43B(h) Tax Deferral Flags
          </span>
          <span className="font-mono text-[26px] font-semibold leading-tight text-[#b45309] tabular-nums">
            {totals.flagged43BhCount}
          </span>
          <span className="text-[12px] text-[#92400e]">Flag only, not a tax bill</span>
        </div>
      </div>

      {/* Vibrant Horizontal Bar Chart: Exposure by Buyer */}
      {cases.length > 0 && (() => {
        const sortedByExposure = [...cases]
          .sort((a, b) => b.totalDuePaise - a.totalDuePaise)
          .slice(0, 6);
        const maxDue = Math.max(1, ...sortedByExposure.map((c) => c.totalDuePaise));
        const notDuePrincipal = Math.max(
          0,
          cases.reduce(
            (sum, c) =>
              c.maxDaysOverdue === 0 ? sum + c.outstandingPrincipalPaise : sum,
            0,
          ),
        );

        return (
          <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[14px] font-semibold text-[#0f172a]">
                  Exposure by Buyer (Principal + Sec 16 Interest)
                </h2>
                <p className="text-[12px] text-[#64748b]">
                  Sorted highest to lowest · Hover any bar for exact breakdown
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-3 py-1 text-[11px]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                <span className="font-medium text-[#475569]">Total:</span>
                <span className="font-mono font-semibold text-[#0f172a] tabular-nums">
                  {formatInrCompactPaise(totals.totalDue)}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {sortedByExposure.map((c) => {
                const isOverdue = c.maxDaysOverdue > 0 && c.outstandingPrincipalPaise > 0;
                const hasInterest = c.totalInterestPaise > 0;
                const pPct = Math.max(
                  c.outstandingPrincipalPaise > 0 ? 2 : 0,
                  (c.outstandingPrincipalPaise / maxDue) * 100,
                );
                const iPct = hasInterest ? Math.max(1.5, (c.totalInterestPaise / maxDue) * 100) : 0;

                return (
                  <Link
                    key={c.buyer.id}
                    href={`/buyer/${c.buyer.id}`}
                    className="group grid grid-cols-1 items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-[#f8fafc] sm:grid-cols-[235px_1fr_130px] sm:gap-4"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold text-[#0f172a] group-hover:text-[#047857]">
                        {c.buyer.name}
                      </div>
                      <span
                        className={`mt-0.5 inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                          isOverdue
                            ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200"
                            : "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200"
                        }`}
                      >
                        {isOverdue ? `${c.maxDaysOverdue}d overdue` : "Not due yet"}
                      </span>
                    </div>

                    <div
                      className="flex h-3.5 w-full items-center gap-0.5 overflow-hidden rounded-full bg-[#f1f5f9] p-0.5 ring-1 ring-inset ring-[#e2e8f0]"
                      title={`${c.buyer.name} — Principal: ${formatInrPaise(
                        c.outstandingPrincipalPaise,
                      )} | Sec 16 Interest: ${formatInrPaise(c.totalInterestPaise)}`}
                    >
                      {c.outstandingPrincipalPaise > 0 && (
                        <div
                          style={{ width: `${pPct}%` }}
                          className={`h-full rounded-full transition-all duration-300 ${
                            isOverdue
                              ? "bg-gradient-to-r from-rose-500 to-orange-400"
                              : "bg-gradient-to-r from-sky-400 to-indigo-500"
                          }`}
                        />
                      )}
                      {hasInterest && (
                        <div
                          style={{ width: `${iPct}%` }}
                          className="h-full min-w-[6px] rounded-full bg-emerald-500 transition-all duration-300"
                        />
                      )}
                    </div>

                    <div className="text-left sm:text-right">
                      <div className="font-mono text-[13px] font-semibold text-[#0f172a] tabular-nums">
                        {formatInrCompactPaise(c.totalDuePaise)}
                      </div>
                      {hasInterest ? (
                        <div className="font-mono text-[10px] font-medium text-[#059669] tabular-nums">
                          +{formatInrPaise(c.totalInterestPaise)} int.
                        </div>
                      ) : (
                        <div className="font-mono text-[10px] text-[#94a3b8]">No interest</div>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#f1f5f9] pt-3 text-[11px] text-[#475569]">
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-4 rounded-full bg-gradient-to-r from-rose-500 to-orange-400" />
                <span>Overdue principal</span>
                <strong className="font-mono text-[#0f172a] tabular-nums">
                  {formatInrCompactPaise(totals.overduePrincipal)}
                </strong>
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-4 rounded-full bg-gradient-to-r from-sky-400 to-indigo-500" />
                <span>Not due principal</span>
                <strong className="font-mono text-[#0f172a] tabular-nums">
                  {formatInrCompactPaise(notDuePrincipal)}
                </strong>
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-4 rounded-full bg-emerald-500" />
                <span>Sec 16 interest</span>
                <strong className="font-mono text-[#047857] tabular-nums">
                  {formatInrPaise(totals.totalInterest)}
                </strong>
              </span>
            </div>
          </section>
        );
      })()}

      {/* Ranked Priority List */}
      {cases.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#cbd5e1] bg-white px-6 py-12 text-center">
          <Users className="mx-auto h-8 w-8 text-[#94a3b8]" />
          <h2 className="mt-3 text-[16px] font-semibold text-[#0f172a]">Your workspace is empty</h2>
          <p className="mt-1 text-[13px] text-[#64748b]">
            Load the 5 verified sample invoices to run the live engine, or add your own buyer and upload a PDF.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              onClick={loadSampleData}
              className="inline-flex items-center gap-2 rounded-md bg-[#059669] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#047857]"
            >
              <RotateCw className="h-4 w-4" />
              Load Sample Data
            </button>
            <Link
              href="/invoices/new"
              className="inline-flex items-center gap-2 rounded-md border border-[#cbd5e1] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
            >
              <FilePlus2 className="h-4 w-4" />
              Add First Invoice
            </Link>
          </div>
        </div>
      ) : (
        <section className="overflow-hidden rounded-lg border border-[#e2e8f0] bg-white">
          <div className="flex flex-col justify-between gap-1 border-b border-[#e2e8f0] px-5 py-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-[16px] font-semibold text-[#0f172a]">
                Today&apos;s Ranked Priority List ({cases.length})
              </h2>
              <p className="text-[12px] text-[#64748b]">
                Ranked by overdue amount, days overdue, interest, 43B(h) flag, and evidence strength
              </p>
            </div>
            <span className="font-mono text-[12px] text-[#64748b] tabular-nums">
              As of {formatDateDisplay(asOf)} (IST)
            </span>
          </div>

          <div className="hidden grid-cols-[64px_1fr_220px_140px] items-center gap-4 border-b border-[#e2e8f0] bg-[#f8fafc] px-5 py-2 text-[11px] font-semibold text-[#64748b] md:grid">
            <span>Score</span>
            <span>Buyer and status</span>
            <span className="text-right">Total due</span>
            <span className="text-right">Actions</span>
          </div>

          <div className="divide-y divide-[#f1f5f9]">
            {cases.map((c) => {
              const scoreClass =
                c.priorityScore >= 70
                  ? "border-[#fecdd3] bg-[#fff1f2] text-[#be123c]"
                  : c.priorityScore >= 40
                    ? "border-[#fde68a] bg-[#fffbeb] text-[#b45309]"
                    : "border-[#e2e8f0] bg-[#f1f5f9] text-[#334155]";

              return (
                <div
                  key={c.buyer.id}
                  className="grid grid-cols-1 gap-3 px-5 py-4 transition hover:bg-[#f8fafc] md:grid-cols-[64px_1fr_220px_140px] md:items-start md:gap-4"
                >
                  <div className="flex items-start gap-3 md:block">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md border font-mono text-[16px] font-semibold tabular-nums ${scoreClass}`}
                    >
                      {c.priorityScore}
                    </div>
                    <div className="md:hidden">
                      <Link
                        href={`/buyer/${c.buyer.id}`}
                        className="text-[14px] font-semibold text-[#0f172a] hover:text-[#047857]"
                      >
                        {c.buyer.name}
                      </Link>
                    </div>
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <Link
                      href={`/buyer/${c.buyer.id}`}
                      className="hidden text-[14px] font-semibold text-[#0f172a] hover:text-[#047857] hover:underline md:inline"
                    >
                      {c.buyer.name}
                    </Link>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <StageBadge stage={c.stage} label={c.stageLabel} />
                      <ProvenanceBadge type={c.buyer.provenance} />
                      {c.hasExposure43Bh && (
                        <span className="rounded border border-[#fde68a] bg-[#fffbeb] px-1.5 py-0.5 text-[11px] font-medium text-[#b45309]">
                          43B(h) flag
                        </span>
                      )}
                      {c.unconfirmedInvoiceCount > 0 && (
                        <span className="rounded border border-[#ddd6fe] bg-[#f5f3ff] px-1.5 py-0.5 text-[11px] font-medium text-[#6d28d9]">
                          {c.unconfirmedInvoiceCount} unconfirmed
                        </span>
                      )}
                    </div>

                    <p className="text-[12px] text-[#475569]">
                      <strong>Next:</strong> {c.recommendation.headline} · <strong>Why:</strong>{" "}
                      {c.priorityReason}
                      {c.earliestDueDate ? ` · Due ${formatDateDisplay(c.earliestDueDate)}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-col md:items-end">
                    <span className="font-mono text-[16px] font-semibold text-[#0f172a] tabular-nums">
                      {formatInrPaise(c.totalDuePaise)}
                    </span>
                    <span className="font-mono text-[12px] text-[#64748b] tabular-nums">
                      P {formatInrCompactPaise(c.outstandingPrincipalPaise)} + I{" "}
                      {formatInrCompactPaise(c.totalInterestPaise)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 md:justify-end">
                    <Link
                      href={`/buyer/${c.buyer.id}`}
                      className="inline-flex items-center rounded-md bg-[#0f172a] px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-[#1e293b]"
                    >
                      Open
                    </Link>
                    <button
                      onClick={() => {
                        if (confirm(`Delete ${c.buyer.name} and all its invoices/payments?`)) {
                          deleteBuyer(c.buyer.id);
                        }
                      }}
                      title="Delete buyer"
                      className="inline-flex items-center rounded-md border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#be123c] transition hover:bg-[#fff1f2]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
