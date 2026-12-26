"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { sanitizeNextPath } from "@/lib/auth/session-config";
import { AuthCard } from "@/components/AuthCard";

function LoginContent() {
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get("next"), "/dashboard");
  const authRequired = searchParams.get("auth") === "required";

  return (
    <AuthCard
      redirectTo={nextPath}
      authRequiredNotice={authRequired}
      title="Account & Sign In"
      subtitle="Sign in with Firebase Auth to access Reclaim AI. Anonymous Judge access is available below."
      showSignOutRedirectHome
    />
  );
}

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md space-y-6 py-4">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Home
      </Link>

      <Suspense
        fallback={
          <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        }
      >
        <LoginContent />
      </Suspense>

      <p className="text-center text-[11px] text-slate-500">
        Synthetic data only during demos. Auth session cookies are HttpOnly, SameSite=Lax, and
        verified server-side with Firebase Admin SDK.
      </p>
    </div>
  );
}
