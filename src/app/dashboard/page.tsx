"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Cog,
  Download,
  FilePlus2,
  Plus,
  RotateCw,
  Trash2,
  Users,
} from "lucide-react";
import { exportCasesToCsv } from "@/engine/csv";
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
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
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
      for (const i of c.invoices) {
        if (
          i.invoice.status === "confirmed" &&
          !i.clock.value.blocked &&
          i.clock.value.daysOverdue > 0 &&
          i.interest.value.principalRemainingPaise > 0
        ) {
          overduePrincipal += i.interest.value.principalRemainingPaise;
          overdueInvoiceCount += 1;
        }
      }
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

  const handleResetDemo = () => {
    resetDemo();
    setShowAddBuyer(false);
    setName("");
    setEmail("");
    setPhone("");
    setGstin("");
    setFormError(null);
    setStatusNotice("Workspace reset — all buyers, invoices, payments, and custom settings cleared.");
    setTimeout(() => setStatusNotice(null), 4000);
  };

  const handleLoadSample = () => {
    loadSampleData();
    setStatusNotice("Loaded Judge Demo Pack: 8 buyers, 12 invoices, 2 partial payments.");
    setTimeout(() => setStatusNotice(null), 4000);
  };

  const handleExportCsv = () => {
    if (cases.length === 0) return;
    const csv = exportCasesToCsv(cases);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reclaim-invoices-${asOf}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusNotice(`Exported all invoices across ${cases.length} buyer(s) to CSV.`);
    setTimeout(() => setStatusNotice(null), 4000);
  };

  if (!hydrated) {
    return <div className="py-16 text-center text-sm text-[#64748b]">Loading workspace…</div>;
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="min-w-0 space-y-1.5">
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
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition hover:opacity-85 ${liveRbi.source === "live"
                  ? "border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]"
                  : "border-[#fde68a] bg-[#fffbeb] text-[#92400e]"
                  }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${liveRbi.source === "live" ? "bg-[#059669]" : "bg-[#d97706]"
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

        <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:flex-nowrap">
          <button
            type="button"
            onClick={() => setShowAddBuyer((v) => !v)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#cbd5e1] bg-white px-3 text-[13px] font-medium text-[#0f172a] transition hover:bg-[#f8fafc]"
          >
            <Plus className="h-3.5 w-3.5 shrink-0 text-[#334155]" />
            Add Buyer
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={cases.length === 0}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#a7f3d0] bg-[#ecfdf5] px-3 text-[13px] font-semibold text-[#047857] transition hover:bg-[#d1fae5] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#cbd5e1] bg-white px-3 text-[13px] font-medium text-[#0f172a] transition hover:bg-[#f8fafc]"
          >
            <RotateCw className="h-3.5 w-3.5 shrink-0 text-[#334155]" />
            {state.sampleLoaded ? "Reload Sample Data" : "Load Sample Data"}
          </button>
          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-md border border-[#fecdd3] bg-white px-3 text-[13px] font-medium text-[#be123c] transition hover:bg-[#fff1f2]"
          >
            Reset Demo
          </button>
        </div>
      </div>

      {statusNotice && (
        <div className="flex items-center justify-between rounded-md border border-[#a7f3d0] bg-[#ecfdf5] px-4 py-2 text-[12px] font-medium text-[#047857]">
          <span>{statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="ml-3 text-[11px] font-semibold underline hover:opacity-80"
          >
            Dismiss
          </button>
        </div>
      )}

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
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-[12px] font-medium ${item.done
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

      {/* Ranked Priority List */}
      {cases.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#cbd5e1] bg-white px-6 py-12 text-center">
          <Users className="mx-auto h-8 w-8 text-[#94a3b8]" />
          <h2 className="mt-3 text-[16px] font-semibold text-[#0f172a]">Your workspace is empty</h2>
          <p className="mt-1 text-[13px] text-[#64748b]">
            Load the 12 synthetic sample invoices across 8 buyers to run the live engine, or add your own buyer and upload a PDF.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={handleLoadSample}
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
