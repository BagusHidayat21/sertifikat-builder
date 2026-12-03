"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLanguage } from "@/contexts/language";
import type { QuickGenerateParams } from "../components/generate/QuickGenerateModal";
import { type GenerateSummary, useCertificateGenerate } from "./useCertificateGenerate";

export type IssueRunState =
  | { phase: "idle" }
  | { phase: "running"; done: number; total: number }
  | { phase: "finished"; summary: GenerateSummary };

/**
 * Runs an issue in the browser (draw, upload, save each certificate) and reports progress, so
 * the page can show a progress bar and a result instead of toasts. Warns before leaving mid-run.
 */
export function useIssueRun(tenantId: string) {
  const { t } = useLanguage();
  const router = useRouter();
  const [state, setState] = useState<IssueRunState>({ phase: "idle" });
  const generate = useCertificateGenerate({
    selectedTenantId: tenantId,
    refresh: async () => router.refresh(),
    t: (key: string) => t(key),
  });

  const running = state.phase === "running";
  useEffect(() => {
    if (!running) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);

  async function start(params: QuickGenerateParams, total: number) {
    setState({ phase: "running", done: 0, total });
    const summary = await generate.handleQuickGenerate(params, {
      silent: true,
      onProgress: (done, all) => setState({ phase: "running", done, total: all }),
    });
    setState({ phase: "finished", summary });
  }

  return { state, start, reset: () => setState({ phase: "idle" }) };
}
