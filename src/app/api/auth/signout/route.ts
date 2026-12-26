import { NextResponse } from "next/server";
import { buildSessionCookieOptions } from "@/lib/auth/session-config";
import { resolveSessionCookieName } from "@/lib/firebase/admin";

export const runtime = "nodejs";

export async function POST() {
  const cookieName = resolveSessionCookieName();
  const isProduction = process.env.NODE_ENV === "production";

  const res = NextResponse.json({ ok: true });
  res.cookies.set(cookieName, "", buildSessionCookieOptions(isProduction, 0));
  return res;
}
