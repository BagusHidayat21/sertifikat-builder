"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/language";
import { saveIssuedRecipients } from "@/features/members";
import type { QuickGenerateParams } from "../components/generate/QuickGenerateModal";
import { type GenerateSummary, useCertificateGenerate } from "./useCertificateGenerate";

export type IssueRunState =
  | { phase: "idle" }
  | { phase: "running"; done: number; total: number }
  | { phase: "finished"; summary: GenerateSummary };

/** Columns of an Excel row that describe the person, saved as a recipient. */
const RECIPIENT_COLUMNS = ["name", "email", "organization", "phone", "job", "address", "city"];

/**
 * Runs an issue in the browser (draw, upload, save each certificate) and reports progress, so
 * the page can show a progress bar and a result instead of toasts. Warns before leaving mid-run.
 */
export function useIssueRun(tenantId: string, slug: string) {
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

  /**
   * An Excel issue also fills the recipient list: each row becomes a recipient (an existing one is
   * reused) and the certificate points to it. If that fails, the certificates are still issued.
   */
  async function withRecipients(params: QuickGenerateParams): Promise<QuickGenerateParams> {
    if (params.dataSource !== "excel" || !params.excelData?.length) return params;
    try {
      const saved = await saveIssuedRecipients(
        slug,
        params.excelData.map((row) =>
          Object.fromEntries(
            RECIPIENT_COLUMNS.map((column) => [column, String(row[column] ?? "")]),
          ),
        ),
      );
      if (!saved.ok) throw new Error("recipients not saved");
      return {
        ...params,
        excelData: params.excelData.map((row, index) => ({
          ...row,
          member_id: saved.ids[index] ?? undefined,
        })),
      };
    } catch {
      toast.warning(t("app.issue.recipientsNotSaved"));
      return params;
    }
  }

  async function start(issue: QuickGenerateParams, total: number) {
    setState({ phase: "running", done: 0, total });
    const params = await withRecipients(issue);
    const summary = await generate.handleQuickGenerate(params, {
      silent: true,
      onProgress: (done, all) => setState({ phase: "running", done, total: all }),
    });
    setState({ phase: "finished", summary });
  }

  return { state, start, reset: () => setState({ phase: "idle" }) };
}
