"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import {
  mapFirebaseAuthError,
  type SafeSessionUser,
} from "@/lib/auth/session-config";
import { getFirebaseClientAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";

interface AuthContextValue {
  configured: boolean;
  adminConfigured: boolean | null;
  loading: boolean;
  judgeEntryEnabled: boolean;
  user: SafeSessionUser | null;
  sessionSynced: boolean;
  error: string | null;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (email: string, password: string) => Promise<boolean>;
  signInAsJudge: () => Promise<boolean>;
  signOut: () => Promise<void>;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function extractErrorCode(err: unknown): string | undefined {
  if (err && typeof err === "object" && "code" in err && typeof err.code === "string") {
    return err.code;
  }
  return undefined;
}

function toSafeUser(fbUser: User, role: string | null = null): SafeSessionUser {
  return {
    uid: fbUser.uid,
    email: fbUser.email ?? null,
    isAnonymous: fbUser.isAnonymous,
    emailVerified: fbUser.emailVerified,
    role,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const configured = useMemo(() => isFirebaseClientConfigured(), []);
  const [adminConfigured, setAdminConfigured] = useState<boolean | null>(null);
  const [judgeEntryEnabled, setJudgeEntryEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<SafeSessionUser | null>(null);
  const [sessionSynced, setSessionSynced] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fbUserRef = useRef<User | null>(null);
  const syncedUidRef = useRef<string | null>(null);
  const inflightSyncRef = useRef<{ uid: string; promise: Promise<SafeSessionUser | null> } | null>(
    null,
  );

  const syncServerSession = useCallback(
    (fbUser: User, allowClaimRefresh: boolean = true): Promise<SafeSessionUser | null> => {
      if (inflightSyncRef.current?.uid === fbUser.uid) {
        return inflightSyncRef.current.promise;
      }

      const promise = (async (): Promise<SafeSessionUser | null> => {
        try {
          const idToken = await fbUser.getIdToken(false);
          const res = await fetch("/api/auth/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken }),
          });

          if (res.status === 503) {
            setAdminConfigured(false);
            setSessionSynced(false);
            return toSafeUser(fbUser);
          }

          if (!res.ok) {
            setSessionSynced(false);
            const payload = (await res.json().catch(() => null)) as {
              message?: string;
              code?: string;
            } | null;
            setError(
              payload?.message ??
                `Server session creation failed (HTTP ${res.status}). Please try again.`,
            );
            return null;
          }

          const data = (await res.json()) as {
            user: SafeSessionUser;
            claimUpdated?: boolean;
          };
          setAdminConfigured(true);

          // If the server just attached { role: "authenticated" }, force-refresh once
          // so both client JWT and server session cookie carry the claim.
          if (data.claimUpdated && allowClaimRefresh) {
            const refreshedToken = await fbUser.getIdToken(true);
            const refreshRes = await fetch("/api/auth/session", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ idToken: refreshedToken }),
            });
            if (refreshRes.ok) {
              const refreshedData = (await refreshRes.json()) as { user: SafeSessionUser };
              setSessionSynced(true);
              return refreshedData.user;
            }
          }

          setSessionSynced(true);
          return data.user;
        } catch {
          setSessionSynced(false);
          setError("Could not reach /api/auth/session to create a session cookie.");
          return null;
        } finally {
          if (inflightSyncRef.current?.uid === fbUser.uid) {
            inflightSyncRef.current = null;
          }
        }
      })();

      inflightSyncRef.current = { uid: fbUser.uid, promise };
      return promise;
    },
    [],
  );

  // Check server config & judge flag once on mount.
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/auth/session");
        if (!res.ok) return;
        const data = (await res.json()) as {
          configured?: boolean;
          judgeEntryEnabled?: boolean;
        };
        if (!active) return;
        if (typeof data.configured === "boolean") setAdminConfigured(data.configured);
        if (typeof data.judgeEntryEnabled === "boolean") {
          setJudgeEntryEnabled(data.judgeEntryEnabled);
        }
      } catch {
        // Leave defaults if unreachable.
      } finally {
        if (active && !configured) {
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [configured]);

  // Subscribe to Firebase client auth state when configured.
  useEffect(() => {
    if (!configured) return;
    const auth = getFirebaseClientAuth();
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      fbUserRef.current = fbUser;
      if (!fbUser) {
        syncedUidRef.current = null;
        setUser(null);
        setSessionSynced(false);
        setLoading(false);
        return;
      }

      setUser(toSafeUser(fbUser));
      if (syncedUidRef.current === fbUser.uid) {
        setLoading(false);
        return;
      }

      syncedUidRef.current = fbUser.uid;
      void (async () => {
        const synced = await syncServerSession(fbUser);
        if (synced) {
          setUser(synced);
        } else {
          // Server rejected session (e.g., judge entry disabled); sign out locally.
          syncedUidRef.current = null;
          await firebaseSignOut(auth).catch(() => undefined);
          setUser(null);
        }
        setLoading(false);
      })();
    });

    return () => unsubscribe();
  }, [configured, syncServerSession]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setError(null);
      const auth = getFirebaseClientAuth();
      if (!auth) {
        setError("Firebase Auth is not configured in this environment.");
        return false;
      }
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        fbUserRef.current = cred.user;
        syncedUidRef.current = cred.user.uid;
        const synced = await syncServerSession(cred.user);
        if (!synced) {
          syncedUidRef.current = null;
          await firebaseSignOut(auth).catch(() => undefined);
          return false;
        }
        setUser(synced);
        return true;
      } catch (err) {
        setError(mapFirebaseAuthError(extractErrorCode(err)));
        return false;
      }
    },
    [syncServerSession],
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setError(null);
      const auth = getFirebaseClientAuth();
      if (!auth) {
        setError("Firebase Auth is not configured in this environment.");
        return false;
      }
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        fbUserRef.current = cred.user;
        syncedUidRef.current = cred.user.uid;
        const synced = await syncServerSession(cred.user);
        if (!synced) {
          syncedUidRef.current = null;
          await firebaseSignOut(auth).catch(() => undefined);
          return false;
        }
        setUser(synced);
        return true;
      } catch (err) {
        setError(mapFirebaseAuthError(extractErrorCode(err)));
        return false;
      }
    },
    [syncServerSession],
  );

  const signInAsJudge = useCallback(async (): Promise<boolean> => {
    setError(null);
    if (!judgeEntryEnabled) {
      setError("Anonymous judge sign-in is currently disabled.");
      return false;
    }
    const auth = getFirebaseClientAuth();
    if (!auth) {
      setError("Firebase Auth is not configured in this environment.");
      return false;
    }
    try {
      const cred = await signInAnonymously(auth);
      fbUserRef.current = cred.user;
      syncedUidRef.current = cred.user.uid;
      const synced = await syncServerSession(cred.user);
      if (!synced) {
        syncedUidRef.current = null;
        await firebaseSignOut(auth).catch(() => undefined);
        return false;
      }
      setUser(synced);
      return true;
    } catch (err) {
      setError(mapFirebaseAuthError(extractErrorCode(err)));
      return false;
    }
  }, [judgeEntryEnabled, syncServerSession]);

  const signOut = useCallback(async () => {
    setError(null);
    const auth = getFirebaseClientAuth();
    syncedUidRef.current = null;
    fbUserRef.current = null;
    try {
      await fetch("/api/auth/signout", { method: "POST" });
    } catch {
      // Ignore network error during cookie clear.
    }
    if (auth) {
      await firebaseSignOut(auth).catch(() => undefined);
    }
    setUser(null);
    setSessionSynced(false);
  }, []);

  const getIdToken = useCallback(async (forceRefresh: boolean = false): Promise<string | null> => {
    const fbUser = fbUserRef.current;
    if (!fbUser) return null;
    try {
      return await fbUser.getIdToken(forceRefresh);
    } catch {
      return null;
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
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
      getIdToken,
      clearError,
    }),
    [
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
      getIdToken,
      clearError,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
