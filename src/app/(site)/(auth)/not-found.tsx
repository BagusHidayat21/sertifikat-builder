import type { Metadata } from "next";
import Link from "next/link";
import { Home, LayoutDashboard } from "lucide-react";
import { StatusMessage } from "@/components/site/StatusMessage";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "404", robots: { index: false } };

export default async function AuthNotFound() {
  const t = await getT();
  return (
    <StatusMessage
      code="404"
      variant="not-found"
      layout="compact"
      badge={t("status.notFound.badge")}
      title={t("status.notFound.title")}
      description={t("status.notFound.description")}
      actions={
        <>
          <Link href="/" className={cn(buttonStyles({ variant: "primary", size: "md" }), "w-full")}>
            <Home aria-hidden="true" />
            {t("status.goHome")}
          </Link>
          <Link
            href="/dashboard"
            className={cn(buttonStyles({ variant: "secondary", size: "md" }), "w-full")}
          >
            <LayoutDashboard aria-hidden="true" />
            {t("status.goDashboard")}
          </Link>
        </>
      }
      hints={[t("status.notFound.hintUrl"), t("status.notFound.hintVerify")]}
    />
  );
}
