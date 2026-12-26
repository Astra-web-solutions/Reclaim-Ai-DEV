"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { sanitizeNextPath } from "@/lib/auth/session-config";
import { useAuth } from "@/components/AuthProvider";
import { useReclaim } from "@/components/ReclaimProvider";

type AuthTab = "signin" | "signup";

interface AuthCardProps {
  redirectTo?: string;
  authRequiredNotice?: boolean;
  title?: string;
  subtitle?: string;
  showSignOutRedirectHome?: boolean;
}

export function AuthCard({
  redirectTo = "/dashboard",
  authRequiredNotice = false,
  title = "Sign in to continue",
  subtitle = "Sign in or create an account to enter Reclaim AI. Judges can use the one-click anonymous option below.",
  showSignOutRedirectHome = false,
}: AuthCardProps) {
  const router = useRouter();
  const safeRedirect = sanitizeNextPath(redirectTo, "/dashboard");
  const {
    configured,
    adminConfigured,
    loading,
    judgeEntryEnabled,
    user,
    sessionSynced,
    error,
    signInWithEmail,
    signUpWithEmail,
    signInAsJudge,
    signOut,
    clearError,
  } = useAuth();
  const { continueAsJudge } = useReclaim();

  const [tab, setTab] = useState<AuthTab>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setSubmitting(true);
    const ok =
      tab === "signin"
        ? await signInWithEmail(email, password)
        : await signUpWithEmail(email, password);
    setSubmitting(false);
    if (ok) {
      router.push(safeRedirect);
    }
  };

  const handleJudgeEntry = async () => {
    setSubmitting(true);
    if (configured) {
      const ok = await signInAsJudge();
      setSubmitting(false);
      if (ok) {
        continueAsJudge(true);
        router.push(safeRedirect);
      }
      return;
    }

    // No-config local fallback so demo mode always works.
    continueAsJudge(true);
    setSubmitting(false);
    router.push(safeRedirect);
  };

  const handleSignOut = async () => {
    setSubmitting(true);
    await signOut();
    setSubmitting(false);
    if (showSignOutRedirectHome) {
      router.push("/");
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-md">
      <div className="mb-5 space-y-1.5">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
          <Lock className="h-3 w-3 text-emerald-600" />
          Sign-in required
        </div>
        <h2 className="text-xl font-bold text-slate-900">{title}</h2>
        <p className="text-xs leading-relaxed text-slate-600">{subtitle}</p>
      </div>

      {authRequiredNotice && !user && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>Please sign in or choose the Judge option to access the workspace.</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Checking session…
        </div>
      ) : user ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-start gap-3">
              <UserCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              <div className="min-w-0 space-y-1">
                <p className="truncate text-sm font-semibold text-emerald-900">
                  {user.isAnonymous ? "Anonymous Judge Session" : user.email ?? "Signed-in User"}
                </p>
                <p className="font-mono text-[11px] text-emerald-800">
                  UID: {user.uid.slice(0, 12)}…
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-white px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" />
                    {sessionSynced ? "Session verified" : "Client auth active"}
                  </span>
                  {user.role && (
                    <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-700">
                      role: {user.role}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {adminConfigured === false && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Server <code className="rounded bg-amber-100 px-1">FIREBASE_ADMIN_*</code> env vars
              are not set yet, so the HttpOnly session cookie was skipped.
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Link
              href={safeRedirect}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              <span>Open Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSignOut()}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
              Sign Out
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {!configured && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
              <strong>Local demo mode:</strong> Firebase client env vars are not configured yet. Use
              the Judge button below to explore locally.
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {configured && (
            <>
              <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    clearError();
                    setTab("signin");
                  }}
                  className={`rounded-md py-1.5 text-xs font-semibold transition ${
                    tab === "signin"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearError();
                    setTab("signup");
                  }}
                  className={`rounded-md py-1.5 text-xs font-semibold transition ${
                    tab === "signup"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete={tab === "signin" ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={tab === "signup" ? "At least 6 characters" : "••••••••"}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : tab === "signin" ? (
                    <LogIn className="h-4 w-4" />
                  ) : (
                    <UserPlus className="h-4 w-4" />
                  )}
                  {tab === "signin" ? "Sign In" : "Create Account"}
                </button>
              </form>

              {adminConfigured === false && (
                <p className="text-[11px] text-amber-800">
                  Note: server Admin SDK env vars are not set, so sign-in stays client-side only
                  until configured.
                </p>
              )}

              {judgeEntryEnabled ? (
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-slate-200" />
                  </div>
                  <div className="relative flex justify-center text-[11px] uppercase tracking-wide text-slate-400">
                    <span className="bg-white px-2">or judge access</span>
                  </div>
                </div>
              ) : (
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                  Anonymous Judge entry is currently turned off by the server configuration.
                </p>
              )}
            </>
          )}

          {(!configured || judgeEntryEnabled) && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleJudgeEntry()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              {configured
                ? "Continue as Judge & Load Samples"
                : "Continue as Judge (Local Demo)"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
