"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { resolveSessionUser, supabaseClient } from "@/lib/supabase/client";
import { findLegacySession, legacyAuthKeys } from "@/lib/supabase/legacy-session";
import { signInWithEmailPassword, signInWithGoogle, type AuthState } from "@/features/auth";

const AuthContext = createContext<AuthState | undefined>(undefined);

/** How long the header waits for the stored session before it shows Login. */
const AUTH_READY_TIMEOUT_MS = 3000;

function clearLegacyRoleKey() {
  try {
    window.localStorage.removeItem("ecert-role");
  } catch {
    /* storage unavailable */
  }
}

/**
 * One-time move of a session the old build left in localStorage into the cookie client
 * (ADR 0007), so nobody is signed out by the switch. The old keys are deleted either way.
 */
async function migrateLegacySession() {
  let legacy: ReturnType<typeof findLegacySession> = null;
  let keys: string[] = [];
  try {
    legacy = findLegacySession(window.localStorage);
    keys = legacyAuthKeys(window.localStorage);
  } catch {
    return;
  }
  if (keys.length === 0) return;
  try {
    const { data } = await supabaseClient.auth.getSession();
    if (!data.session && legacy) {
      const { error } = await supabaseClient.auth.setSession({
        access_token: legacy.accessToken,
        refresh_token: legacy.refreshToken,
      });
      if (error) console.error("Moving the stored session failed:", error.message);
    }
  } catch (err) {
    console.error("Moving the stored session failed:", err);
  } finally {
    keys.forEach((key) => window.localStorage.removeItem(key));
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    let cancelled = false;
    clearLegacyRoleKey();

    const initializeAuth = async () => {
      try {
        await migrateLegacySession();
        const {
          data: { session },
          error: sessionError,
        } = await supabaseClient.auth.getSession();

        if (cancelled) return;
        if (sessionError) {
          console.error("Session initialization error:", sessionError);
          return;
        }

        const user = await resolveSessionUser(session);
        if (!cancelled) setIsAuthenticated(Boolean(user?.email));
      } catch (err) {
        if (!cancelled) console.error("Auth initialization failed:", err);
      } finally {
        if (!cancelled) setInitialized(true);
      }
    };

    void initializeAuth();

    // getSession() keeps retrying a token refresh while Supabase is unreachable, which would hide
    // the Login button indefinitely. Show the signed-out header after a short wait; a session that
    // restores later still swaps it for the avatar.
    const readyTimer = setTimeout(() => {
      if (!cancelled) setInitialized(true);
    }, AUTH_READY_TIMEOUT_MS);

    const { data: authListener } = supabaseClient.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      if (event === "SIGNED_OUT" || !session) {
        clearLegacyRoleKey();
        setIsAuthenticated(false);
        return;
      }
      if (event === "SIGNED_IN" && session.user?.email) {
        setIsAuthenticated(true);
      }
    });

    return () => {
      cancelled = true;
      clearTimeout(readyTimer);
      authListener.subscription.unsubscribe();
    };
  }, []);

  const signIn = async (rawEmail: string, password: string) => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      throw new Error("Supabase is not configured. Please check your environment variables.");
    }
    const normalized = rawEmail.toLowerCase().trim();
    await signInWithEmailPassword(normalized, password);
    setIsAuthenticated(true);
  };

  const signInWithOAuth = async (provider: "google") => {
    if (provider === "google") {
      await signInWithGoogle();
    }
  };

  const signOut = async () => {
    try {
      setIsAuthenticated(false);
      clearLegacyRoleKey();
      await supabaseClient.auth.signOut({ scope: "global" });
      router.push("/");
      router.refresh();
    } catch (err) {
      console.error("Error during sign out:", err);
      setIsAuthenticated(false);
      router.push("/");
    }
  };

  return (
    <AuthContext.Provider
      value={{ initialized, isAuthenticated, signIn, signInWithOAuth, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
