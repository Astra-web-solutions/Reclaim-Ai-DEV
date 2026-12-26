import { NextResponse } from "next/server";
import { z } from "zod";
import {
  SESSION_EXPIRES_IN_MS,
  buildSessionCookieOptions,
  extractSafeSessionUser,
  isJudgeEntryEnabled,
} from "@/lib/auth/session-config";
import {
  ensureAuthenticatedRoleClaim,
  getFirebaseAdminAuth,
  isFirebaseAdminConfigured,
  resolveSessionCookieName,
  verifyServerSession,
} from "@/lib/firebase/admin";

export const runtime = "nodejs";

const SessionRequestSchema = z.object({
  idToken: z.string().min(10).max(8192),
});

function getSafeErrorCode(err: unknown): string | undefined {
  if (err && typeof err === "object" && "code" in err && typeof err.code === "string") {
    const code = err.code.trim();
    if (/^[A-Za-z0-9/_-]{1,64}$/.test(code)) return code;
  }
  return undefined;
}

export async function GET() {
  const configured = isFirebaseAdminConfigured();
  const judgeEntryEnabled = isJudgeEntryEnabled(process.env.JUDGE_ENTRY_ENABLED);

  if (!configured) {
    return NextResponse.json({
      configured: false,
      judgeEntryEnabled,
      user: null,
    });
  }

  const user = await verifyServerSession();
  return NextResponse.json({
    configured: true,
    judgeEntryEnabled,
    user,
  });
}

export async function POST(req: Request) {
  let adminAuth;
  try {
    adminAuth = getFirebaseAdminAuth();
  } catch (err) {
    const code = getSafeErrorCode(err);
    return NextResponse.json(
      {
        error: "ADMIN_INIT_FAILED",
        code,
        message: code
          ? `Firebase Admin SDK failed to initialize (${code}). Check FIREBASE_ADMIN_* settings.`
          : "Firebase Admin SDK failed to initialize. Check FIREBASE_ADMIN_* settings.",
      },
      { status: 500 },
    );
  }

  if (!adminAuth) {
    return NextResponse.json(
      {
        error: "AUTH_NOT_CONFIGURED",
        message: "Firebase Admin SDK is not configured on the server.",
      },
      { status: 503 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { error: "INVALID_JSON", message: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const parsed = SessionRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_TOKEN", message: "Missing or invalid ID token." },
      { status: 400 },
    );
  }

  try {
    const { idToken } = parsed.data;
    const decoded = await adminAuth.verifyIdToken(idToken, true);
    const isAnonymous = decoded.firebase?.sign_in_provider === "anonymous";

    if (isAnonymous && !isJudgeEntryEnabled(process.env.JUDGE_ENTRY_ENABLED)) {
      return NextResponse.json(
        {
          error: "JUDGE_ENTRY_DISABLED",
          message: "Anonymous judge sign-in is currently disabled.",
        },
        { status: 403 },
      );
    }

    // Best-effort custom claim sync so Supabase Third-Party Auth JWTs include role="authenticated".
    let claimUpdated = false;
    let role: string | null = typeof decoded.role === "string" ? decoded.role : null;
    try {
      const claimResult = await ensureAuthenticatedRoleClaim(adminAuth, decoded);
      claimUpdated = claimResult.claimUpdated;
      role = claimResult.role;
    } catch {
      // Do not fail session creation if claim sync transiently fails.
    }

    const sessionCookie = await adminAuth.createSessionCookie(idToken, {
      expiresIn: SESSION_EXPIRES_IN_MS,
    });

    const cookieName = resolveSessionCookieName();
    const isProduction = process.env.NODE_ENV === "production";
    const safeUser = extractSafeSessionUser({ ...decoded, role });

    const res = NextResponse.json({
      user: safeUser,
      claimUpdated,
    });
    res.cookies.set(cookieName, sessionCookie, buildSessionCookieOptions(isProduction));
    return res;
  } catch (err) {
    const code = getSafeErrorCode(err);
    return NextResponse.json(
      {
        error: "UNAUTHORIZED",
        code,
        message: code
          ? `Could not verify sign-in token (${code}). Please try signing in again.`
          : "Could not verify sign-in token. Please sign in again.",
      },
      { status: 401 },
    );
  }
}
