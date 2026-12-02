"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseClient } from "@/lib/supabase/client";
import {
  getUserAccess,
  signInWithEmailPassword,
  signInWithGoogle,
  signInWithGitHub,
} from "@/features/auth/service";
import type { Role, AuthState, LoginMode } from "@/features/auth/types";

// ── 1. Context ────────────────────────────────────────────────────────────────
const AuthContext = createContext<AuthState | undefined>(undefined);

/** How long the header waits for the stored session before it shows Login. */
const AUTH_READY_TIMEOUT_MS = 3000;

// ── 2. Shared storage helpers ─────────────────────────────────────────────────
function clearAuthStorage() {
  try {
    window.localStorage.removeItem("ecert-role");
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key?.startsWith("sb-")) keysToRemove.push(key);
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    console.log("Cleared auth storage keys:", keysToRemove);
  } catch (err) {
    console.error("Error clearing auth storage:", err);
  }
}

// ── 3. Provider ───────────────────────────────────────────────────────────────
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [role, setRole] = useState<Role>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [hasSubscription, setHasSubscription] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openLogin, setOpenLoginState] = useState(false);
  const [loginMode, setLoginMode] = useState<LoginMode>("login");
  const openAuthDialog = useCallback((mode: LoginMode) => {
    setLoginMode(mode);
    setOpenLoginState(true);
  }, []);
  // Older callers only open or close the dialog: they always get the sign-in form.
  const setOpenLogin = useCallback((open: boolean) => {
    if (open) setLoginMode("login");
    setOpenLoginState(open);
  }, []);
  const [isInitialized, setIsInitialized] = useState(false);

  // ── Auth initialization + listener ─────────────────────────────────────────
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        // Skip session restore if no Supabase auth keys in localStorage
        let hasSupabaseAuth = false;
        try {
          for (let i = 0; i < window.localStorage.length; i++) {
            const key = window.localStorage.key(i);
            if (key?.startsWith("sb-") && key.includes("auth-token")) {
              hasSupabaseAuth = true;
              break;
            }
          }
        } catch {
          /* ignore */
        }

        if (!hasSupabaseAuth) {
          console.log("No auth tokens found in storage, skipping session restoration");
          setIsInitialized(true);
          return;
        }

        const {
          data: { session },
          error: sessionError,
        } = await supabaseClient.auth.getSession();
        console.log("Initializing auth state:", { session: !!session, error: sessionError });

        if (sessionError) {
          console.error("Session initialization error:", sessionError);
          setIsInitialized(true);
          return;
        }

        if (session?.user?.email) {
          const normalized = session.user.email.toLowerCase().trim();
          setEmail(normalized);
          try {
            const { role: fetchedRole, hasSubscription: fetchedSub } = await getUserAccess(
              session.user.id,
            );
            setRole(fetchedRole);
            setHasSubscription(fetchedSub);
            setError(null);
          } catch (err) {
            console.error("Error fetching user role on init:", err);
            setRole(null);
            setHasSubscription(false);
            setError("Failed to fetch user role. Please try signing in again.");
          }
        }
      } catch (err) {
        console.error("Auth initialization failed:", err);
      } finally {
        setIsInitialized(true);
      }
    };

    void initializeAuth();

    // getSession() keeps retrying a token refresh while Supabase is unreachable, which would hide the
    // Login button indefinitely. Show the signed-out header after a short wait; a session that
    // restores later still swaps it for the avatar.
    const readyTimer = setTimeout(() => setIsInitialized(true), AUTH_READY_TIMEOUT_MS);

    const { data: authListener } = supabaseClient.auth.onAuthStateChange(async (event, session) => {
      console.log("Auth state change:", event, session?.user?.email);

      if (event === "SIGNED_OUT" || !session) {
        clearAuthStorage();
        setRole(null);
        setEmail(null);
        setHasSubscription(false);
        setError(null);
        setLoading(false);
        return;
      }

      if (event === "SIGNED_IN" && session.user?.email) {
        const normalized = session.user.email.toLowerCase().trim();
        setEmail(normalized);

        void (async () => {
          try {
            // The profile row is created by a database trigger when the account is created
            // (and by the API on first use if it is missing); nothing to sync from the browser.
            // Fetch role with retry
            let fetchedRole: Role = null;
            let retries = 3;
            while (retries > 0 && fetchedRole === null) {
              try {
                const { role: r, hasSubscription: sub } = await getUserAccess(session.user.id);
                fetchedRole = r;
                setHasSubscription(sub);
                if (fetchedRole === null && retries > 1)
                  await new Promise((res) => setTimeout(res, 500));
              } catch (err) {
                console.error(`Role fetch attempt ${4 - retries}:`, err);
              }
              retries--;
            }

            setRole(fetchedRole);
            try {
              window.localStorage.setItem("ecert-role", fetchedRole || "public");
            } catch {
              /* ignore */
            }

            // Clear data cache on auth change
            try {
              const { dataCache } = await import("@/lib/cache/data-cache");
              dataCache.clear();
            } catch {
              /* ignore */
            }

            setError(null);
            setLoading(false);
          } catch (err) {
            console.error("Error processing auth state:", err);
            setRole(null);
            setError("Failed to fetch user role. Please try signing in again.");
            setLoading(false);
          }
        })();
      }
      // TOKEN_REFRESHED — no state change needed
    });

    return () => {
      clearTimeout(readyTimer);
      authListener.subscription.unsubscribe();
    };
  }, []);

  // ── signIn ──────────────────────────────────────────────────────────────────
  const signIn = useCallback(
    async (rawEmail: string, password: string) => {
      setLoading(true);
      setError(null);
      try {
        if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
          throw new Error("Supabase is not configured. Please check your environment variables.");
        }
        const normalized = rawEmail.toLowerCase().trim();
        await signInWithEmailPassword(normalized, password);

        await new Promise((res) => setTimeout(res, 100));
        setLoading(false);
        setOpenLogin(false);
      } catch (err: unknown) {
        console.error("Sign in error:", err);
        let message = "An unexpected error occurred";
        if (typeof err === "object" && err && "message" in err) {
          const msg = String((err as { message?: string }).message);
          if (msg.includes("Invalid login credentials")) message = "Invalid email or password";
          else if (msg.includes("Email not confirmed"))
            message = "Please check your email and confirm your account";
          else if (msg.includes("Too many requests"))
            message = "Too many login attempts. Please try again later";
          else if (msg.includes("Supabase is not configured"))
            message = "Authentication service is not configured. Please contact support";
          else message = msg;
        }
        setError(message);
        setLoading(false);
        throw new Error(message);
      }
    },
    [setOpenLogin],
  );

  // ── signInWithOAuth ─────────────────────────────────────────────────────────
  const signInWithOAuth = useCallback(
    async (provider: "google" | "github") => {
      setLoading(true);
      setError(null);
      try {
        setOpenLogin(false);
        if (provider === "google") await signInWithGoogle();
        else await signInWithGitHub();
        // Loading stays true — OAuth redirects away
      } catch (err: unknown) {
        console.error("OAuth sign in error:", err);
        let message = "Failed to initiate OAuth login";
        if (typeof err === "object" && err && "message" in err) {
          message = String((err as { message?: string }).message);
        }
        setError(message);
        setLoading(false);
        setOpenLogin(true);
        throw new Error(message);
      }
    },
    [setOpenLogin],
  );

  // ── signOut / localSignOut (identical behaviour, kept for API compat) ────────
  const performSignOut = useCallback(async () => {
    setRole(null);
    setEmail(null);
    setError(null);
    clearAuthStorage();
    await supabaseClient.auth.signOut({ scope: "global" });
    await new Promise((res) => setTimeout(res, 100));
    router.push("/");
    console.log("Sign out completed");
  }, [router]);

  const signOut = useCallback(async () => {
    try {
      await performSignOut();
    } catch (err) {
      console.error("Error during sign out:", err);
      setRole(null);
      setEmail(null);
      setError(null);
      router.push("/");
    }
  }, [performSignOut, router]);

  // localSignOut is intentionally kept as a separate exported function so
  // existing call sites don't need to change, but internally delegates.
  const localSignOut = signOut;

  // ── refreshRole ─────────────────────────────────────────────────────────────
  const refreshRole = useCallback(async () => {
    if (!email) return;
    try {
      const {
        data: { session },
      } = await supabaseClient.auth.getSession();
      if (!session?.user) return;
      const { role: fetchedRole, hasSubscription: fetchedSub } = await getUserAccess(
        session.user.id,
      );
      setRole(fetchedRole);
      setHasSubscription(fetchedSub);
      try {
        window.localStorage.setItem("ecert-role", fetchedRole || "public");
      } catch {
        /* ignore */
      }
    } catch (err) {
      console.error("Error refreshing user role:", err);
    }
  }, [email]);

  // ── Context value ───────────────────────────────────────────────────────────
  const value = useMemo<AuthState>(
    () => ({
      role,
      email,
      isAuthenticated: !!email,
      hasSubscription,
      loading,
      error,
      openLogin,
      loginMode,
      initialized: isInitialized,
      setOpenLogin,
      openAuthDialog,
      signIn,
      signInWithOAuth,
      signOut,
      localSignOut,
      refreshRole,
    }),
    [
      role,
      email,
      hasSubscription,
      loading,
      error,
      openLogin,
      loginMode,
      isInitialized,
      openAuthDialog,
      setOpenLogin,
      signIn,
      signInWithOAuth,
      signOut,
      localSignOut,
      refreshRole,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ── 4. Hook ───────────────────────────────────────────────────────────────────
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
