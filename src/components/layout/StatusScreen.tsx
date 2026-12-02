"use client";

import Link from "next/link";
import { AlertTriangle, FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language";

interface StatusScreenProps {
  variant: "notFound" | "error";
  /** Shown on the error variant: re-fetches and re-renders the failed segment. */
  onRetry?: () => void;
  /** Error id from the server (error.digest), so support can match the server log. */
  digest?: string;
}

/** Full-page message for not-found.tsx and error.tsx route conventions. */
export function StatusScreen({ variant, onRetry, digest }: StatusScreenProps) {
  const { t } = useLanguage();
  const isError = variant === "error";
  const Icon = isError ? AlertTriangle : FileQuestion;

  return (
    <main className="min-h-screen w-full bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-4">
      <div className="text-center max-w-md">
        <div className="w-20 h-20 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-6">
          <Icon className="w-10 h-10 text-red-500" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-3">
          {t(isError ? "status.error.title" : "status.notFound.title")}
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mb-6">
          {t(isError ? "status.error.description" : "status.notFound.description")}
        </p>
        <div className="flex gap-3 justify-center">
          {isError && onRetry && (
            <Button onClick={onRetry} variant="outline">
              {t("common.tryAgain")}
            </Button>
          )}
          <Button asChild className="gradient-primary text-white">
            <Link href="/">{t("status.goHome")}</Link>
          </Button>
        </div>
        {digest && <p className="mt-6 text-xs text-gray-400">ID: {digest}</p>}
      </div>
    </main>
  );
}
