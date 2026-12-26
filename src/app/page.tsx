"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  FileSearch,
  MailCheck,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { sanitizeNextPath } from "@/lib/auth/session-config";
import { AuthCard } from "@/components/AuthCard";
import { useAuth } from "@/components/AuthProvider";
import { useReclaim } from "@/components/ReclaimProvider";

function LandingAuthPanel() {
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get("next"), "/dashboard");
  const authRequired = searchParams.get("auth") === "required";

  return (
    <AuthCard
      redirectTo={nextPath}
      authRequiredNotice={authRequired}
      title="Sign in to enter Reclaim AI"
      subtitle="Create a free account or sign in with email & password. Judges can click the anonymous option below to load sample invoices immediately."
    />
  );
}

export default function LandingPage() {
  const router = useRouter();
  const { configured, user } = useAuth();
  const { resetDemo, state } = useReclaim();

  const canEnterApp = !configured || Boolean(user);

  const handleStartEmpty = () => {
    resetDemo();
    router.push("/dashboard");
  };

  return (
    <div className="space-y-10 py-4 sm:py-6">
      {/* Hero + Login-first entry card */}
      <section className="grid items-start gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9 lg:col-span-7">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              <Sparkles className="h-3.5 w-3.5" />
              LARPATHON MVP · Pure Engine + Confirm Gate + Grounded AI
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              Get paid what you are owed,{" "}
              <span className="text-emerald-600">with proof.</span>
            </h1>

            <p className="text-base leading-relaxed text-slate-600">
              Delayed-payment recovery copilot for Indian micro and small suppliers under the MSMED Act.
              AI reads invoices and drafts follow-ups — <strong>AI never does the math.</strong> Every due date,
              compound interest figure, and Sec 43B(h) flag is computed deterministically in whole integer paise.
            </p>

            {canEnterApp ? (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  onClick={() => router.push("/dashboard")}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  <span>
                    {state.buyers.length > 0
                      ? `Open Dashboard (${state.buyers.length} buyers)`
                      : "Open Dashboard"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  onClick={handleStartEmpty}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
                >
                  Start Empty
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700">
                <strong className="text-slate-900">Protected workspace:</strong> Every account stays
                private behind Firebase Authentication. Sign in on the right to enter the dashboard,
                or choose <strong>Continue as Judge &amp; Load Samples</strong> for instant access.
              </div>
            )}

            <p className="text-xs text-slate-500">
              Sample data inserts <strong>raw invoice inputs only</strong> — all interest,
              stages, and priority scores are calculated live by the deterministic engine.
            </p>
          </div>
        </div>

        <div className="lg:col-span-5">
          <Suspense
            fallback={
              <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            }
          >
            <LandingAuthPanel />
          </Suspense>
        </div>
      </section>

      {/* Core architectural soul */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <Calculator className="h-5 w-5 text-sky-600" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900">Deterministic Engine</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Pure TypeScript in <code className="rounded bg-slate-100 px-1">BigInt</code> paise: 15d/45d clock,
            Sec 16 interest (3× RBI rate = 18.75% p.a.), Sec 43B(h) flag, stage 0–4.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <FileSearch className="h-5 w-5 text-violet-600" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900">AI Extract + Confirm Gate</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Upload PDF/PNG invoices to Gemini. Extracted fields start{" "}
            <code className="rounded bg-slate-100 px-1">unconfirmed</code> and never affect totals until you verify.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <MailCheck className="h-5 w-5 text-emerald-600" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900">Grounded Email Guard</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            AI uses <code className="rounded bg-slate-100 px-1">{"{{placeholders}}"}</code> filled by code. A
            checker blocks hallucinated rupees or dates. Review unlocks{" "}
            <code className="rounded bg-slate-100 px-1">mailto:</code>.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <ShieldCheck className="h-5 w-5 text-amber-600" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900">Honest Disclaimers</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Unverified legal conventions carry explicit{" "}
            <code className="rounded bg-slate-100 px-1">UNVERIFIED</code> badges. Clean fallbacks whenever AI is unavailable.
          </p>
        </div>
      </section>

      {/* Judge quick guide */}
      <section className="rounded-xl border border-slate-200 bg-slate-900 p-6 text-white">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-emerald-400">
          60-Second Judge Walkthrough
        </h2>
        <div className="mt-4 grid gap-3 text-sm sm:grid-cols-5">
          {[
            "Click Continue as Judge to sign in & load samples",
            "Inspect ranked priorities & Stage 0–4 dashboard",
            "Add / upload a sample PDF & confirm extracted fields",
            "Open top buyer & record a partial payment live",
            "Generate a guarded follow-up email & unlock mailto:",
          ].map((step, i) => (
            <div key={i} className="flex items-start gap-2 rounded-lg bg-white/5 p-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span className="text-xs leading-relaxed text-slate-200">{step}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
