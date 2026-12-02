"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { destinationAfterSignIn } from "../redirects";

/** How long to wait for the role after signing in before going on without it. */
const ROLE_WAIT_MS = 4000;

/**
 * On the sign-in and sign-up pages: once there is a session, go to `next` (or the person's home
 * in the app). Covers both a visitor who is already signed in and one who just signed in.
 * The role decides the home page, so it waits for the role, but not forever.
 */
export function useRedirectWhenSignedIn(next: string | null) {
  const router = useRouter();
  const { initialized, isAuthenticated, role } = useAuth();

  useEffect(() => {
    if (!initialized || !isAuthenticated) return;
    if (role !== null) {
      router.replace(destinationAfterSignIn(role, next));
      return;
    }
    const timer = window.setTimeout(
      () => router.replace(destinationAfterSignIn(null, next)),
      ROLE_WAIT_MS,
    );
    return () => window.clearTimeout(timer);
  }, [initialized, isAuthenticated, role, next, router]);

  return { redirecting: initialized && isAuthenticated };
}
