"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/lib/api/auth-fetch";

type InviteState = "checking" | "signedOut" | "joining" | "invalid" | "failed";
type JoinResult = "joining" | "invalid" | "failed";

/** Key the dashboard reads to know which organization is open. */
const SELECTED_TENANT_KEY = "ecert-selected-tenant-id";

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

    (async () => {
      const response = await authFetch("/api/tenants/invites/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (cancelled) return;
      if (response.status === 404 || response.status === 410) {
        setResult("invalid");
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const { tenant_id: tenantId } = (await response.json()) as { tenant_id: string };
      try {
        window.localStorage.setItem(SELECTED_TENANT_KEY, tenantId);
      } catch {}
      if (!cancelled)
        router.replace(`/tenants/${encodeURIComponent(tenantId)}` as `/tenants/${string}`);
    })().catch((error: unknown) => {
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
