"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Lock, Scale, ShieldCheck } from "lucide-react";
import { LEGAL_DISCLAIMER, UNVERIFIED_NOTES } from "@/engine/constants";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0f172a]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </Link>

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Scale className="h-5 w-5 text-[#059669]" />
          <h1 className="text-2xl font-bold text-[#0f172a]">About, Legal Basis &amp; Privacy</h1>
        </div>
        <p className="text-sm text-[#64748b]">
          How Reclaim AI separates deterministic statutory rules from optional AI assistance.
        </p>
      </div>

      <section className="space-y-3 rounded-lg border border-[#e2e8f0] bg-white p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#0f172a]">
          <ShieldCheck className="h-4 w-4 text-[#059669]" />
          Core Architecture Boundary
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-[#475569]">
          <li>
            <strong>Offline Deterministic Engine (<code>src/engine/</code>):</strong> Zero AI, DB, or network calls. Computes due dates, next FY end (31 March), Sec 16 compound interest (<code>BigInt</code> whole paise), Sec 43B(h) flags, stages (0–4), priority scores, rule-based action recommendations, CSV validation, and MSEFC Markdown summaries.
          </li>
          <li>
            <strong>AI Assist Layer (Optional):</strong> Uses Gemini only to extract invoice text/fields from PDFs/images (held as <code>unconfirmed</code> behind a human Confirm Gate) and draft personalized emails using <code>{"{{placeholders}}"}</code> checked by a deterministic grounding guard.
          </li>
          <li>
            <strong>No Auto-Send:</strong> Follow-up messages only open prefilled <code>mailto:</code> or <code>wa.me</code> links after you tick a review checkbox.
          </li>
        </ul>
      </section>

      <section className="space-y-3 rounded-lg border border-[#e2e8f0] bg-white p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#0f172a]">
          <Lock className="h-4 w-4 text-[#0284c7]" />
          Privacy &amp; Data Handling
        </h2>
        <p className="text-sm text-[#475569]">
          All workspace state lives strictly inside your browser&apos;s <code>localStorage</code> and can be wiped instantly with <strong>Reset Demo</strong>. Uploaded invoice files sent to the AI extractor route are forwarded to Google Gemini strictly for extraction and are not permanently stored by this app. Use <strong>synthetic data only</strong> during this demo.
        </p>
      </section>

      <section className="space-y-3 rounded-lg border border-[#fcd34d] bg-[#fffbeb] p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#92400e]">
          <AlertTriangle className="h-4 w-4 text-[#d97706]" />
          Statutory Conventions Marked UNVERIFIED
        </h2>
        <p className="text-xs text-[#92400e]">{LEGAL_DISCLAIMER}</p>
        <ul className="list-disc space-y-1.5 pl-5 text-xs text-[#78350f]">
          {Object.values(UNVERIFIED_NOTES).map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
