import { NextResponse, type NextRequest } from "next/server";
import {
  getSessionCookieName,
  hasFirebaseClientConfig,
  isProtectedPath,
} from "@/lib/auth/session-config";

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (!isProtectedPath(pathname)) {
    return NextResponse.next();
  }

  const firebaseConfigured = hasFirebaseClientConfig({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  });

  // Preserve zero-config local demo fallback when Firebase env vars are unset.
  if (!firebaseConfigured) {
    return NextResponse.next();
  }

  const cookieName = getSessionCookieName(process.env.AUTH_SESSION_COOKIE_NAME);
  const sessionCookie = req.cookies.get(cookieName)?.value;

  if (!sessionCookie) {
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = "/";
    loginUrl.search = "";
    loginUrl.searchParams.set("auth", "required");
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/invoices/:path*", "/buyer/:path*", "/settings/:path*"],
};
