"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/language";
import { prepareSheetIssuance } from "../actions";
import type { QuickGenerateParams } from "../components/generate/QuickGenerateModal";
import type { ExcelTarget } from "../issue-plan";
import { buildIssueParams, type IssueAnswers } from "../issue-params";
import { buildRetryGenerateParams } from "../issue-retry";
import type { RowRange } from "../row-range";
import { type GenerateSummary, useCertificateGenerate } from "./useCertificateGenerate";

export type IssueRunState =
  | { phase: "idle" }
  | { phase: "running"; done: number; total: number }
  | { phase: "finished"; summary: GenerateSummary };

export interface SheetIssueContext {
  /** Full un-sliced rows from the Excel file or paste; filtered and validated on the server. */
  allRows: Record<string, string>[];
  selection: RowRange;
  mapping: Record<string, string>;
  targets: ExcelTarget[];
  firstRow: number;
  answers: IssueAnswers;
}

/**
 * Runs an issue in the browser (draw, upload, save each certificate) and reports progress, so
 * the page can show a progress bar and a result instead of toasts. Warns before leaving mid-run.
 * For sheet sources (Excel/paste), re-validates and filters the chosen rows on the server first.
 */
export function useIssueRun(tenantId: string, slug: string) {
  const { t } = useLanguage();
  const router = useRouter();
  const [state, setState] = useState<IssueRunState>({ phase: "idle" });
  const [retryPlan, setRetryPlan] = useState<{ params: QuickGenerateParams; total: number } | null>(
    null,
  );
  const lastParamsRef = useRef<QuickGenerateParams | null>(null);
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

  async function resolveParams(
    issue: QuickGenerateParams,
    sheetContext?: SheetIssueContext,
  ): Promise<{ params: QuickGenerateParams; total: number } | null> {
    if (!sheetContext) return { params: issue, total: issue.members?.length ?? 0 };

    const prepared = await prepareSheetIssuance(slug, {
      rows: sheetContext.allRows,
      selection: sheetContext.selection,
      mapping: sheetContext.mapping,
      targets: sheetContext.targets,
      firstRow: sheetContext.firstRow,
    });

    if (!prepared.ok) {
      if (prepared.error === "invalidSelection") {
        toast.error(t("app.issue.block.range"));
      } else if (prepared.error === "rowProblems") {
        toast.error(t("app.issue.block.problems"));
      } else {
        toast.error(t("app.issue.serverValidationFailed"));
      }
      return null;
    }

    if (!prepared.recipientsSaved) {
      toast.warning(t("app.issue.recipientsNotSaved"));
    }

    // Build generation parameters strictly from the server-filtered rows and server-matched IDs.
    const rebuilt = buildIssueParams({
      ...sheetContext.answers,
      sheetRows: prepared.rows,
    });

    const enriched: QuickGenerateParams = {
      ...rebuilt,
      excelData: (rebuilt.excelData ?? []).map((row, index) => ({
        ...row,
        member_id: prepared.memberIds[index] ?? undefined,
      })),
    };

    return { params: enriched, total: prepared.rows.length };
  }

  async function start(
    issue: QuickGenerateParams,
    total: number,
    sheetContext?: SheetIssueContext,
  ) {
    setState({ phase: "running", done: 0, total });
    const resolved = await resolveParams(issue, sheetContext);
    if (!resolved) {
      setState({ phase: "idle" });
      return;
    }
    setState({ phase: "running", done: 0, total: resolved.total });
    setRetryPlan(null);
    lastParamsRef.current = resolved.params;
    const summary = await generate.handleQuickGenerate(resolved.params, {
      silent: true,
      onProgress: (done, all) => setState({ phase: "running", done, total: all }),
    });
    const nextRetry = buildRetryGenerateParams(
      resolved.params,
      summary.failures.map((f) => f.rowIndex),
    );
    setRetryPlan(nextRetry);
    setState({ phase: "finished", summary });
  }

  async function retryFailed() {
    if (!retryPlan) return;
    const { params, total } = retryPlan;
    setRetryPlan(null);
    lastParamsRef.current = params;
    setState({ phase: "running", done: 0, total });
    const summary = await generate.handleQuickGenerate(params, {
      silent: true,
      onProgress: (done, all) => setState({ phase: "running", done, total: all }),
    });
    const nextRetry = buildRetryGenerateParams(
      params,
      summary.failures.map((f) => f.rowIndex),
    );
    setRetryPlan(nextRetry);
    setState({ phase: "finished", summary });
  }

  return {
    state,
    start,
    retryFailed,
    retryableCount: retryPlan?.total ?? 0,
    reset: () => {
      lastParamsRef.current = null;
      setRetryPlan(null);
      setState({ phase: "idle" });
    },
  };
}
