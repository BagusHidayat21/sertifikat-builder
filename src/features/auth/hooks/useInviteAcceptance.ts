"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/lib/api/auth-fetch";

type InviteState = "checking" | "signedOut" | "joining" | "invalid" | "failed";
type JoinResult = "joining" | "invalid" | "failed";
type AcceptOutcome = { kind: "ok"; slug: string | null } | { kind: "invalid" };

const inFlightAccepts = new Map<string, Promise<AcceptOutcome>>();

function acceptInviteOnce(token: string): Promise<AcceptOutcome> {
  const existing = inFlightAccepts.get(token);
  if (existing) return existing;

  const promise = (async (): Promise<AcceptOutcome> => {
    const response = await authFetch("/api/tenants/invites/accept", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    if (response.status === 404 || response.status === 410) return { kind: "invalid" };
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { slug } = (await response.json()) as { slug: string | null };
    return { kind: "ok", slug };
  })().finally(() => {
    inFlightAccepts.delete(token);
  });

  inFlightAccepts.set(token, promise);
  return promise;
}

/**
 * /invite/[token]: a signed-in person joins the inviting organization (the server checks the token,
 * its expiry and the role); a visitor is asked to sign in or sign up first and comes back here.
 */
export function useInviteAcceptance(token: string) {
  const router = useRouter();
  const { initialized, isAuthenticated } = useAuth();
  // Only the outcome of the request is state; "checking" and "signedOut" follow from the session.
  const [result, setResult] = useState<JoinResult>("joining");

  useEffect(() => {
    if (!initialized || !isAuthenticated) return;
    let cancelled = false;

    acceptInviteOnce(token)
      .then((outcome) => {
        if (cancelled) return;
        if (outcome.kind === "invalid") {
          setResult("invalid");
          return;
        }
        router.replace(outcome.slug ? (`/org/${outcome.slug}` as Route) : "/dashboard?semua=1");
      })
      .catch((error: unknown) => {
        console.error("Accepting the invite failed:", error);
        if (!cancelled) setResult("failed");
      });

    return () => {
      cancelled = true;
    };
  }, [initialized, isAuthenticated, token, router]);

  const state: InviteState = !initialized ? "checking" : !isAuthenticated ? "signedOut" : result;
  return { state };
}
