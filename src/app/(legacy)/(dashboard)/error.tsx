"use client";

import { useEffect } from "react";
import { StatusScreen } from "@/components/layout/StatusScreen";

export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : undefined;

  return <StatusScreen variant="error" onRetry={retry} digest={digest} />;
}
