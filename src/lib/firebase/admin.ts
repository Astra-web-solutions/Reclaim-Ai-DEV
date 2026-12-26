import "server-only";

import { cert, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth, type DecodedIdToken } from "firebase-admin/auth";
import { cookies } from "next/headers";
import {
  AUTH_ROLE_CLAIM,
  extractSafeSessionUser,
  getSessionCookieName,
  hasFirebaseAdminConfig,
  normalizePrivateKey,
  type SafeSessionUser,
} from "@/lib/auth/session-config";

function readAdminEnv() {
  return {
    projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
    clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY,
  };
}

let cachedAdminApp: App | null = null;

export function isFirebaseAdminConfigured(): boolean {
  return hasFirebaseAdminConfig(readAdminEnv());
}

export function getFirebaseAdminApp(): App | null {
  if (cachedAdminApp) return cachedAdminApp;

  const env = readAdminEnv();
  const privateKey = normalizePrivateKey(env.privateKey);
  if (!hasFirebaseAdminConfig(env) || !env.projectId || !env.clientEmail || !privateKey) {
    return null;
  }

  cachedAdminApp =
    getApps().length > 0
      ? getApp()
      : initializeApp({
          credential: cert({
            projectId: env.projectId.trim(),
            clientEmail: env.clientEmail.trim(),
            privateKey,
          }),
        });
  return cachedAdminApp;
}

export function getFirebaseAdminAuth(): Auth | null {
  const app = getFirebaseAdminApp();
  return app ? getAuth(app) : null;
}

export function resolveSessionCookieName(): string {
  return getSessionCookieName(process.env.AUTH_SESSION_COOKIE_NAME);
}

/**
 * Ensures Firebase JWTs carry `{ role: "authenticated" }` so future Supabase
 * Third-Party Auth policies accept the token without altering existing custom claims.
 */
export async function ensureAuthenticatedRoleClaim(
  adminAuth: Auth,
  decoded: DecodedIdToken,
): Promise<{ claimUpdated: boolean; role: string }> {
  if (decoded.role === AUTH_ROLE_CLAIM) {
    return { claimUpdated: false, role: AUTH_ROLE_CLAIM };
  }

  const existingRole = typeof decoded.role === "string" ? decoded.role : null;
  if (existingRole && existingRole !== AUTH_ROLE_CLAIM) {
    // Do not overwrite an explicit non-default role claim.
    return { claimUpdated: false, role: existingRole };
  }

  const userRecord = await adminAuth.getUser(decoded.uid);
  const currentClaims = userRecord.customClaims ?? {};
  if (currentClaims.role === AUTH_ROLE_CLAIM) {
    return { claimUpdated: false, role: AUTH_ROLE_CLAIM };
  }

  await adminAuth.setCustomUserClaims(decoded.uid, {
    ...currentClaims,
    role: AUTH_ROLE_CLAIM,
  });

  return { claimUpdated: true, role: AUTH_ROLE_CLAIM };
}

export async function verifyServerSession(): Promise<SafeSessionUser | null> {
  const adminAuth = getFirebaseAdminAuth();
  if (!adminAuth) return null;

  const cookieStore = await cookies();
  const cookieName = resolveSessionCookieName();
  const sessionCookie = cookieStore.get(cookieName)?.value;
  if (!sessionCookie) return null;

  try {
    const decoded = await adminAuth.verifySessionCookie(sessionCookie, true);
    return extractSafeSessionUser(decoded);
  } catch {
    return null;
  }
}

export async function requireServerAuthIfConfigured(): Promise<
  { ok: true; user: SafeSessionUser | null } | { ok: false; status: 401; error: string; message: string }
> {
  if (!isFirebaseAdminConfigured()) {
    return { ok: true, user: null };
  }

  const user = await verifyServerSession();
  if (!user) {
    return {
      ok: false,
      status: 401,
      error: "UNAUTHORIZED",
      message: "Sign in required to use this endpoint.",
    };
  }

  return { ok: true, user };
}
