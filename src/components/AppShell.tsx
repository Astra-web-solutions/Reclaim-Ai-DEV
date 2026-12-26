"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FilePlus2,
  Info,
  LayoutDashboard,
  LogIn,
  Scale,
  Settings,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { LEGAL_DISCLAIMER } from "@/engine/constants";
import { AuthGate } from "@/components/AuthGate";
import { useAuth } from "@/components/AuthProvider";
import { useReclaim } from "@/components/ReclaimProvider";

export function ReclaimLogo({ size = "md" }: { size?: "sm" | "md" }) {
  const box = size === "sm" ? "h-7 w-7" : "h-8 w-8";
  const icon = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";
  return (
    <span
      className={`flex ${box} shrink-0 items-center justify-center rounded-lg bg-[#059669] text-white shadow-sm`}
    >
      <Scale className={icon} />
    </span>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { hydrated, state } = useReclaim();
  const { configured, user } = useAuth();
  const canAccessWorkspace = !configured || Boolean(user);
  const showDemoBanner = hydrated && state.isJudgeMode && pathname !== "/";

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc]">
      {/* Synthetic data warning bar */}
      {showDemoBanner && (
        <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-900">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-700" />
            Synthetic data only during this demo — uploaded invoices are sent to Gemini for extraction.
          </span>
        </div>
      )}

      {/* Main header — unified Reclaim AI symbol on every page */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
            <ReclaimLogo />
            <span className="whitespace-nowrap text-base tracking-tight">Reclaim AI</span>
            <span className="hidden rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-600 sm:inline">
              MSMED MVP
            </span>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-2">
            {canAccessWorkspace && (
              <>
                <Link
                  href="/dashboard"
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    pathname === "/dashboard"
                      ? "bg-slate-900 text-white"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <LayoutDashboard className="h-4 w-4" />
                  <span className="hidden sm:inline">Dashboard</span>
                </Link>
                <Link
                  href="/settings"
                  title="Settings"
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                    pathname === "/settings"
                      ? "bg-slate-900 text-white"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Settings className="h-4 w-4" />
                  <span className="hidden md:inline">Settings</span>
                </Link>
              </>
            )}
            <Link
              href="/about"
              title="About & Legal"
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                pathname === "/about"
                  ? "bg-slate-900 text-white"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Info className="h-4 w-4" />
              <span className="hidden md:inline">About</span>
            </Link>
            <Link
              href="/login"
              title={
                user
                  ? user.isAnonymous
                    ? "Anonymous Judge Session"
                    : user.email ?? "Account"
                  : "Sign In"
              }
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                pathname === "/login"
                  ? "bg-slate-900 text-white"
                  : user
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : canAccessWorkspace
                      ? "text-slate-700 hover:bg-slate-100"
                      : "bg-emerald-600 px-3 text-white hover:bg-emerald-700"
              }`}
            >
              {user ? <UserCheck className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
              <span className={canAccessWorkspace ? "hidden lg:inline" : "inline"}>
                {user ? (user.isAnonymous ? "Judge" : "Account") : "Sign In"}
              </span>
            </Link>
            {canAccessWorkspace && (
              <Link
                href="/invoices/new"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  pathname === "/invoices/new"
                    ? "bg-emerald-700 text-white"
                    : "bg-emerald-600 text-white hover:bg-emerald-700"
                }`}
              >
                <FilePlus2 className="h-4 w-4" />
                <span className="hidden sm:inline">Add Invoice</span>
                <span className="sm:hidden">Add</span>
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <AuthGate>{children}</AuthGate>
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 py-4 text-center text-xs text-slate-600">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 sm:flex-row">
          <div className="no-print flex items-center gap-2">
            <ReclaimLogo size="sm" />
            <span className="font-semibold text-slate-800">Reclaim AI</span>
          </div>
          <p className="font-medium text-slate-700">{LEGAL_DISCLAIMER}</p>
        </div>
        <p className="no-print mt-1.5 text-slate-500">
          AI reads &amp; drafts — AI never does the math. Calculations run in pure deterministic TypeScript using whole integer paise.
        </p>
      </footer>
    </div>
  );
}
