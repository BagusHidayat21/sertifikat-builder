import { toast } from "sonner";
import type { Member } from "@/features/members";
import { getTemplateLayout } from "@/features/templates";
import { getTemplateDefaults, type TemplateDefaults } from "@/lib/constants/template-defaults";
import { ImageLoadError } from "@/lib/render/utils/image-loader";
import {
  type BatchGenerateContext,
  excelCellText,
  type GenerateFailure,
  type GenerateRunOptions,
  type GenerateSummary,
  isBatchFatal,
  logGenerateFailure,
  quietToast,
  RENDER_DATA_FLUSH_SIZE,
  SYSTEM_COLUMNS,
  UploadRejectedError,
} from "../generate-helpers";
import { InsufficientCreditsError, PromoInvalidError } from "../mutations";
import { layoutToCertificateDefaults } from "../layout-defaults";
import { getExistingCertificateNumbers } from "../queries";
import { saveRenderDataMany, type RenderDataEntry } from "../render-data";
import { getCurrentUserTenantRoleForCertificate, getTenantCertificateCode } from "../service";
import type { IssueGenerateParams } from "../types";
import { generateSingleCertificate } from "./generate-single";
import { prepareExcelRows } from "./validate-excel-rows";

export interface RunGenerationDeps {
  tenantId: string;
  refresh: () => Promise<void>;
  t: (key: string) => string;
}

function failureReason(err: unknown, t: (key: string) => string): string {
  if (err instanceof InsufficientCreditsError) return t("app.billing.insufficientCredits");
  if (err instanceof PromoInvalidError) return t("app.billing.promoInvalid");
  if (err instanceof ImageLoadError) return t("certGenerate.templateImageUnavailable");
  if (err instanceof UploadRejectedError) {
    return t(err.status === 401 ? "certGenerate.sessionExpired" : "certGenerate.uploadRejected");
  }
  return t("certGenerate.renderFailed");
}

function reportBatchToast(
  total: number,
  generated: number,
  failures: GenerateFailure[],
  warnings: string[],
  t: (key: string) => string,
) {
  if (generated > 0) {
    toast.success(
      `${t("quickGenerate.successMultiple")} ${generated}/${total} ${t("quickGenerate.certificatesGenerated")}`,
      { duration: 4000 },
    );
  }
  if (failures.length > 0) {
    const first = failures[0];
    toast.error(
      t("certGenerate.failedSummary")
        .replace("{failed}", String(total - generated))
        .replace("{total}", String(total))
        .replace("{first}", `${first.label}: ${first.reason}`),
      { duration: 15000 },
    );
  }
  if (warnings.length > 0) {
    toast.warning(
      t("certGenerate.warningSummary")
        .replace("{count}", String(warnings.length))
        .replace("{details}", warnings.slice(0, 3).join("; ")),
      { duration: 15000 },
    );
  }
}

/**
 * Imperative certificate batch generation runner (members or Excel/paste rows).
 * Replaces the former 836-line `useCertificateGenerate` pseudo-hook with zero React hook state.
 */
export async function runGenerationBatch(
  deps: RunGenerationDeps,
  params: IssueGenerateParams,
  options: GenerateRunOptions = {},
): Promise<GenerateSummary> {
  const { tenantId, refresh, t } = deps;
  const { onProgress, silent = false, promoCode, beforeIssue } = options;
  const notify = silent ? quietToast : toast;
  const summary: GenerateSummary = {
    total: 0,
    generated: 0,
    failures: [],
    warnings: [],
    problems: [],
  };

  const report = (
    total: number,
    generated: number,
    failures: GenerateFailure[],
    warnings: string[],
  ) => {
    Object.assign(summary, { total, generated, failures, warnings });
    if (!silent) reportBatchToast(total, generated, failures, warnings, t);
  };

  const loadingToast = notify.loading(t("quickGenerate.generatingCertificates"));
  try {
    const [layoutConfig, tenantRole, tenantCode] = await Promise.all([
      getTemplateLayout(params.template.id),
      tenantId ? getCurrentUserTenantRoleForCertificate(tenantId) : Promise.resolve("verified"),
      tenantId ? getTenantCertificateCode(tenantId) : Promise.resolve(null),
    ]);
    if (tenantId && !tenantRole) throw new Error("You are not a member of this tenant");

    let defaults: TemplateDefaults | null = layoutToCertificateDefaults(
      params.template,
      layoutConfig,
    );
    if (!defaults) {
      const tplId = params.template.is_dual_template
        ? `${params.template.id}_certificate`
        : params.template.id;
      defaults = getTemplateDefaults(tplId);
    }
    if (!defaults || !defaults.textLayers || defaults.textLayers.length === 0) {
      throw new Error(
        "Template layout not configured. Please configure the template layout first in Templates page.",
      );
    }

    if (params.dataSource === "member") {
      if (!params.members?.length || !params.certificateData) {
        throw new Error("No member(s) provided for certificate generation");
      }
      const total = params.members.length;
      if (beforeIssue) {
        const gate = await beforeIssue(total);
        if (!gate.ok) {
          notify.dismiss(loadingToast);
          summary.error = gate.reason;
          notify.error(gate.reason, { duration: 6000 });
          return summary;
        }
      }
      let generated = 0;
      let done = 0;
      onProgress?.(0, total);
      const failures: GenerateFailure[] = [];
      const warnings: string[] = [];
      const pendingRenderData: RenderDataEntry[] = [];
      const flushRenderData = async () => {
        if (pendingRenderData.length === 0) return;
        await saveRenderDataMany(pendingRenderData.splice(0, pendingRenderData.length));
      };
      const manualNo = params.certificateData.certificate_no?.trim();
      const existingNumbers = manualNo
        ? await getExistingCertificateNumbers([manualNo])
        : new Set<string>();
      const batchContext: BatchGenerateContext = {
        skipRoleCheck: true,
        tenantCode,
        promoCode,
        existingNumbers,
        enqueueRenderData: (entry) => pendingRenderData.push(entry),
      };
      try {
        for (const [memberIndex, member] of params.members.entries()) {
          try {
            const result = await generateSingleCertificate({
              tenantId,
              template: params.template,
              member,
              certData: params.certificateData,
              defaults,
              dateFormat: params.dateFormat,
              scoreData: params.scoreDataMap?.[member.id],
              layoutConfig,
              includeSignatures: params.includeSignatures ?? true,
              batchName: params.batchName,
              batchContext,
              t,
            });
            generated++;
            warnings.push(...result.warnings.map((w) => `${member.name}: ${w}`));
            if (pendingRenderData.length >= RENDER_DATA_FLUSH_SIZE) await flushRenderData();
            notify.loading(`${t("quickGenerate.generatingCertificates")} ${generated}/${total}`, {
              id: loadingToast,
            });
          } catch (e) {
            logGenerateFailure(member.name, e);
            failures.push({
              label: member.name,
              reason: failureReason(e, t),
              rowIndex: memberIndex,
            });
            if (isBatchFatal(e)) break;
          } finally {
            onProgress?.(++done, total);
          }
        }
      } finally {
        await flushRenderData();
      }
      notify.dismiss(loadingToast);
      report(total, generated, failures, warnings);
    } else if (params.dataSource === "excel" && params.excelData) {
      const rows = prepareExcelRows(params, t);
      if (rows.problems.length > 0) {
        notify.dismiss(loadingToast);
        summary.problems = rows.problems;
        notify.error(
          t("certGenerate.excelInvalid")
            .replace("{count}", String(rows.problems.length))
            .replace("{details}", rows.problems.slice(0, 5).join("; ")),
          { duration: 15000 },
        );
        return summary;
      }

      const total = rows.valid.length;
      if (beforeIssue) {
        const gate = await beforeIssue(total);
        if (!gate.ok) {
          notify.dismiss(loadingToast);
          summary.error = gate.reason;
          notify.error(gate.reason, { duration: 6000 });
          return summary;
        }
      }
      let generated = 0;
      let done = 0;
      onProgress?.(0, total);
      const failures: GenerateFailure[] = [];
      const warnings: string[] = [];
      const pendingRenderData: RenderDataEntry[] = [];
      const flushRenderData = async () => {
        if (pendingRenderData.length === 0) return;
        await saveRenderDataMany(pendingRenderData.splice(0, pendingRenderData.length));
      };
      const manualNumbers = rows.valid
        .map(({ row }) => String(row.certificate_no || row.cert_no || "").trim())
        .filter(Boolean);
      const existingNumbers = await getExistingCertificateNumbers(manualNumbers);
      const batchContext: BatchGenerateContext = {
        skipRoleCheck: true,
        tenantCode,
        promoCode,
        existingNumbers,
        enqueueRenderData: (entry) => pendingRenderData.push(entry),
      };
      try {
        for (const [index, { row, name, issueDate, expiredDate }] of rows.valid.entries()) {
          try {
            const certNo = String(row.certificate_no || row.cert_no || "");
            const savedId = typeof row.member_id === "string" ? row.member_id : "";
            const tempMember: Member = {
              id: savedId || `temp-${Date.now()}-${index}`,
              name,
              email: String(row.email || ""),
              organization: String(row.organization || ""),
              phone: String(row.phone || ""),
              job: String(row.job || ""),
              date_of_birth: null,
              address: String(row.address || ""),
              city: String(row.city || ""),
              notes: "",
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            };
            const excelRowData: Record<string, string> = {};
            for (const [k, v] of Object.entries(row)) {
              if (SYSTEM_COLUMNS.has(k)) continue;
              const text = excelCellText(v, params.dateFormat);
              if (text) excelRowData[k] = text;
            }
            let excelScoreData: Record<string, string> | undefined;
            if (params.template.score_image_url && layoutConfig?.score) {
              excelScoreData = {};
              for (const layer of layoutConfig.score.textLayers || []) {
                if (
                  ["name", "certificate_no", "issue_date", "score_date", "description"].includes(
                    layer.id,
                  )
                )
                  continue;
                const text = excelCellText(row[layer.id], params.dateFormat);
                if (text) excelScoreData[layer.id] = text;
              }
            }
            const result = await generateSingleCertificate({
              tenantId,
              template: params.template,
              member: tempMember,
              certData: {
                certificate_no: certNo,
                description: String(row.description || ""),
                issue_date: issueDate,
                expired_date: expiredDate,
                no_expiry: params.certificateData?.no_expiry,
              },
              defaults,
              dateFormat: params.dateFormat,
              scoreData: excelScoreData,
              layoutConfig,
              excelRowData,
              includeSignatures: params.includeSignatures ?? true,
              batchName: params.batchName,
              batchContext,
              t,
            });
            generated++;
            warnings.push(...result.warnings.map((w) => `${name}: ${w}`));
            if (pendingRenderData.length >= RENDER_DATA_FLUSH_SIZE) await flushRenderData();
            notify.loading(`${t("quickGenerate.generatingCertificates")} ${generated}/${total}`, {
              id: loadingToast,
            });
          } catch (e) {
            logGenerateFailure(`Excel row ${index + 1}: ${name}`, e);
            const rawIndex = params.excelData ? params.excelData.indexOf(row) : index;
            failures.push({
              label: name,
              reason: failureReason(e, t),
              rowIndex: rawIndex >= 0 ? rawIndex : index,
            });
            if (isBatchFatal(e)) break;
          } finally {
            onProgress?.(++done, total);
          }
        }
      } finally {
        await flushRenderData();
      }
      notify.dismiss(loadingToast);
      report(total, generated, failures, warnings);
    }

    await refresh();
  } catch (error: unknown) {
    summary.error = error instanceof Error ? error.message : "Failed to generate certificate";
    notify.dismiss(loadingToast);
    notify.error(summary.error, { duration: 3000 });
  }
  return summary;
}
