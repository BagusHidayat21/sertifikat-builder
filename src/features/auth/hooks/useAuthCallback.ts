"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { supabaseClient } from "@/lib/supabase/client";
import { destinationAfterSignIn } from "../redirects";
import { getUserAccess } from "../service";

/**
 * /auth/callback: where Google sign-in, the sign-up confirmation email and the password reset
 * email come back. The Supabase client reads the `code` from the URL by itself
 * (detectSessionInUrl); getSession() waits for that. The manual exchange is only a fallback.
 * Then it moves on to `next`, or to the person's home in the app.
 */
export function useAuthCallback() {
  const router = useRouter();
  const params = useSearchParams();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const code = params.get("code");
    const next = params.get("next");

    async function finish() {
      if (params.get("error") && !code) {
        setFailed(true);
        return;
      }
      let {
        data: { session },
      } = await supabaseClient.auth.getSession();
      if (!session && code) {
        const exchanged = await supabaseClient.auth.exchangeCodeForSession(code);
        session = exchanged.data.session;
      }
      if (cancelled) return;
      if (!session) {
        setFailed(true);
        return;
      }
      const role = await getUserAccess(session.user.id)
        .then((access) => access.role)
        .catch(() => null);
      if (!cancelled) router.replace(destinationAfterSignIn(role, next));
    }

    finish().catch((error: unknown) => {
      console.error("Auth callback failed:", error);
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [params, router]);

  return { failed };
}
