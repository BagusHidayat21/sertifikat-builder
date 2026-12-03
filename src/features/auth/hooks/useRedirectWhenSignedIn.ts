"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { destinationAfterSignIn } from "../redirects";

/**
 * On the sign-in and sign-up pages: once there is a session, go to `next` (or /dashboard).
 * Covers both a visitor who is already signed in and one who just signed in.
 */
export function useRedirectWhenSignedIn(next: string | null) {
  const router = useRouter();
  const { initialized, isAuthenticated } = useAuth();

  useEffect(() => {
    if (initialized && isAuthenticated) router.replace(destinationAfterSignIn(next));
  }, [initialized, isAuthenticated, next, router]);

  return { redirecting: initialized && isAuthenticated };
}
