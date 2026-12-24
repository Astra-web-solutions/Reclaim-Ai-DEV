"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
} from "lucide-react";
import { BANK_RATE_BPS, SEC16_MULTIPLIER } from "@/engine/constants";
import { todayIstIso } from "@/engine/dates";
import { parsePercentToBps } from "@/engine/format";
import type { SupplierClass } from "@/engine/types";
import type { RbiRatePayload } from "@/lib/rbi-rates";
import { useReclaim } from "@/components/ReclaimProvider";
import { DEFAULT_SUPPLIER_PROFILE } from "@/lib/sample-seed";

export default function SettingsPage() {
  const { hydrated, asOf, bankRateBps, state, updateSettings, updateProfile } = useReclaim();
  const [savedNotice, setSavedNotice] = useState(false);
  const [fetchingRbi, setFetchingRbi] = useState(false);
  const [rbiData, setRbiData] = useState<RbiRatePayload | null>(null);
  const [rbiError, setRbiError] = useState<string | null>(null);

  const [asOfInput, setAsOfInput] = useState(asOf);
  const [ratePercent, setRatePercent] = useState((bankRateBps / 100).toFixed(2));
  const [name, setName] = useState(state.profile.name);
  const [email, setEmail] = useState(state.profile.email);
  const [phone, setPhone] = useState(state.profile.phone);
  const [gstin, setGstin] = useState(state.profile.gstin ?? "");
  const [supplierClass, setSupplierClass] = useState<SupplierClass>(state.profile.supplierClass);
  const [udyamRegistered, setUdyamRegistered] = useState(state.profile.udyamRegistered);
  const [isTrader, setIsTrader] = useState(state.profile.isTrader);
  const syncedOnHydrateRef = useRef(false);

  useEffect(() => {
    if (!hydrated || syncedOnHydrateRef.current) return;
    syncedOnHydrateRef.current = true;
    setAsOfInput(asOf);
    setRatePercent((bankRateBps / 100).toFixed(2));
    setName(state.profile.name);
    setEmail(state.profile.email);
    setPhone(state.profile.phone);
    setGstin(state.profile.gstin ?? "");
    setSupplierClass(state.profile.supplierClass);
    setUdyamRegistered(state.profile.udyamRegistered);
    setIsTrader(state.profile.isTrader);
  }, [hydrated, asOf, bankRateBps, state.profile]);

  if (!hydrated) {
    return <div className="py-16 text-center text-sm text-[#64748b]">Loading settings…</div>;
  }

  const parsedRate = Number(ratePercent);
  const effectiveAnnual = Number.isFinite(parsedRate) ? parsedRate * SEC16_MULTIPLIER : 0;

  const handleFetchLiveRbi = async () => {
    setFetchingRbi(true);
    setRbiError(null);
    try {
      const res = await fetch("/api/rates/rbi?force=1");
      if (!res.ok) throw new Error("Fetch failed");
      const data = (await res.json()) as RbiRatePayload;
      setRbiData(data);
    } catch {
      setRbiError("Could not reach /api/rates/rbi — keep using current rate or enter manually.");
    } finally {
      setFetchingRbi(false);
    }
  };

  const handleApplyLiveRate = () => {
    if (!rbiData) return;
    setRatePercent(rbiData.bankRatePercent);
    updateSettings({ bankRateBps: rbiData.bankRateBps });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedBps = parsePercentToBps(ratePercent);
    const clampedBps = Math.max(0, Math.min(3000, parsedBps ?? BANK_RATE_BPS));
    updateSettings({
      asOfOverride: asOfInput || null,
      bankRateBps: clampedBps,
    });
    updateProfile({
      name: name.trim() || DEFAULT_SUPPLIER_PROFILE.name,
      email: email.trim() || DEFAULT_SUPPLIER_PROFILE.email,
      phone: phone.trim(),
      gstin: gstin.trim() || undefined,
      supplierClass,
      udyamRegistered,
      isTrader,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleResetDefaults = () => {
    const today = todayIstIso();
    setAsOfInput(today);
    setRatePercent((BANK_RATE_BPS / 100).toFixed(2));
    setName(DEFAULT_SUPPLIER_PROFILE.name);
    setEmail(DEFAULT_SUPPLIER_PROFILE.email);
    setPhone(DEFAULT_SUPPLIER_PROFILE.phone);
    setGstin(DEFAULT_SUPPLIER_PROFILE.gstin ?? "");
    setSupplierClass(DEFAULT_SUPPLIER_PROFILE.supplierClass);
    setUdyamRegistered(DEFAULT_SUPPLIER_PROFILE.udyamRegistered);
    setIsTrader(DEFAULT_SUPPLIER_PROFILE.isTrader);
    updateSettings({ asOfOverride: null, bankRateBps: BANK_RATE_BPS });
    updateProfile({ ...DEFAULT_SUPPLIER_PROFILE });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0f172a]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
        <button
          type="button"
          onClick={handleResetDefaults}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#cbd5e1] bg-white px-3 py-1.5 text-xs font-medium text-[#475569] hover:bg-[#f8fafc]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Defaults
        </button>
      </div>

      <div>
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-5 w-5 text-[#059669]" />
          <h1 className="text-2xl font-bold text-[#0f172a]">Engine &amp; Supplier Settings</h1>
        </div>
        <p className="mt-1 text-sm text-[#64748b]">
          Changes recalculate every buyer&apos;s due dates, Sec 16 interest, 43B(h) flag, stage, and priority live across the app.
        </p>
      </div>

      {/* Live RBI Bank Rate Fetcher */}
      <section className="space-y-3 rounded-lg border border-[#bae6fd] bg-[#f0f9ff] p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold text-[#0c4a6e]">
              Live RBI Bank Rate Feed (rbi.org.in)
            </h2>
            <p className="mt-0.5 text-xs text-[#0369a1]">
              Checks the official Reserve Bank of India website with strict bounds (3–15%) and falls back honestly if unreachable.
            </p>
          </div>
          <button
            type="button"
            disabled={fetchingRbi}
            onClick={() => void handleFetchLiveRbi()}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-[#0284c7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0369a1] disabled:opacity-50"
          >
            {fetchingRbi ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {fetchingRbi ? "Checking RBI…" : "Fetch Live RBI Rate"}
          </button>
        </div>

        {rbiError && <p className="text-xs text-[#be123c]">{rbiError}</p>}

        {rbiData && (
          <div className="space-y-3 rounded-md border border-[#bae6fd] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    rbiData.source === "live"
                      ? "border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]"
                      : "border-[#fde68a] bg-[#fffbeb] text-[#92400e]"
                  }`}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {rbiData.source === "live" ? "Live · rbi.org.in" : "Fallback · Cached"}
                </span>
                <span className="font-mono text-sm font-semibold text-[#0f172a]">
                  Bank Rate: {rbiData.bankRatePercent}% → Sec 16: {rbiData.sec16AnnualPercent}% p.a.
                </span>
              </div>

              <button
                type="button"
                onClick={handleApplyLiveRate}
                className="rounded-md bg-[#059669] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#047857]"
              >
                Apply {rbiData.bankRatePercent}% to Engine
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#475569]">
              {rbiData.repoRatePercent && (
                <span>
                  Policy Repo: <strong className="font-mono">{rbiData.repoRatePercent}%</strong>
                </span>
              )}
              {rbiData.sdfRatePercent && (
                <span>
                  SDF: <strong className="font-mono">{rbiData.sdfRatePercent}%</strong>
                </span>
              )}
              {rbiData.msfRatePercent && (
                <span>
                  MSF: <strong className="font-mono">{rbiData.msfRatePercent}%</strong>
                </span>
              )}
              <a
                href={rbiData.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#0284c7] hover:underline"
              >
                Verify on rbi.org.in
                <ExternalLink className="h-3 w-3" />
              </a>
              <span className="text-[#64748b]">
                Checked: {new Date(rbiData.checkedAt).toLocaleString("en-IN")}
              </span>
            </div>

            <p className="text-[11px] text-[#64748b]">{rbiData.note}</p>
          </div>
        )}
      </section>

      <form onSubmit={handleSave} className="space-y-6 rounded-lg border border-[#e2e8f0] bg-white p-6">
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-[#0f172a]">Calculation Parameters</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#475569]">
                Valuation / &ldquo;As Of&rdquo; Date (UTC)
              </label>
              <input
                type="date"
                value={asOfInput}
                onChange={(e) => setAsOfInput(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-[#cbd5e1] px-3 font-mono text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475569]">
                RBI Bank Rate (% p.a.)
              </label>
              <input
                type="number"
                step="0.05"
                min="0"
                max="30"
                value={ratePercent}
                onChange={(e) => setRatePercent(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-[#cbd5e1] px-3 font-mono text-sm"
              />
              <p className="mt-1 text-[11px] text-[#047857]">
                Sec 16 rate = 3 × bank rate ={" "}
                <strong className="font-mono">{effectiveAnnual.toFixed(2)}% p.a.</strong>
              </p>
            </div>
          </div>
        </div>

        <hr className="border-[#e2e8f0]" />

        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-[#0f172a]">
            Supplier Profile (controls Sec 43B(h) eligibility)
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#475569]">Supplier Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-[#cbd5e1] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569]">Supplier Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-[#cbd5e1] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569]">Phone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-[#cbd5e1] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569]">
                Enterprise Class
              </label>
              <select
                value={supplierClass}
                onChange={(e) => setSupplierClass(e.target.value as SupplierClass)}
                className="mt-1 h-10 w-full rounded-md border border-[#cbd5e1] bg-white px-3 text-sm"
              >
                <option value="micro">Micro (43B(h) eligible)</option>
                <option value="small">Small (43B(h) eligible)</option>
                <option value="medium">Medium (not eligible)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#0f172a]">
              <input
                type="checkbox"
                checked={udyamRegistered}
                onChange={(e) => setUdyamRegistered(e.target.checked)}
                className="h-4 w-4 rounded border-[#cbd5e1] text-[#059669]"
              />
              Udyam registered
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#0f172a]">
              <input
                type="checkbox"
                checked={isTrader}
                onChange={(e) => setIsTrader(e.target.checked)}
                className="h-4 w-4 rounded border-[#cbd5e1] text-[#059669]"
              />
              Wholesale/Retail Trader (excluded from 43B(h))
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#e2e8f0] pt-4">
          <span className="text-xs font-medium text-[#047857]">
            {savedNotice ? "Saved — all calculations updated live!" : ""}
          </span>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-md bg-[#059669] px-5 py-2 text-sm font-semibold text-white hover:bg-[#047857]"
          >
            <Save className="h-4 w-4" />
            Save &amp; Recalculate
          </button>
        </div>
      </form>
    </div>
  );
}
