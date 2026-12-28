import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/app/AdminShell";
import { getT } from "@/contexts/language/server";
import { requirePlatformViewer } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("admin.title"),
    robots: { index: false, follow: false },
  };
}

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const viewer = await requirePlatformViewer("/admin");
  return <AdminShell viewer={viewer}>{children}</AdminShell>;
}
