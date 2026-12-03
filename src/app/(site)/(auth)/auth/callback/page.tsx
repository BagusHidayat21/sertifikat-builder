import type { Metadata } from "next";
import { Suspense } from "react";
import { getT } from "@/contexts/language/server";
import { AuthCallbackStatus } from "@/features/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("authPage.callback.metaTitle"), robots: { index: false } };
}

/** Return address of Google sign-in and of the confirmation and reset emails. */
export default function AuthCallbackPage() {
  return (
    // The status reads the URL (useSearchParams), which needs a Suspense boundary.
    <Suspense>
      <AuthCallbackStatus />
    </Suspense>
  );
}
