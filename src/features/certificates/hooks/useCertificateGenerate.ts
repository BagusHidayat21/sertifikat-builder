import { useState } from "react";
import { toast } from "sonner";
import {
  Template,
  getTemplateImageUrl,
  getTemplateScoreImageUrl,
  getTemplateLayout,
  getTemplatesForTenant,
} from "@/features/templates";
import { Member, getMembersForTenant } from "@/features/members";
import { TemplateDefaults, getTemplateDefaults } from "@/lib/constants/template-defaults";
import { TemplateLayoutConfig, usesLegacyAdjustments } from "@/types/template-layout";
import {
  createCertificate,
  CreateCertificateData,
  generateCertificateNumber,
  getCurrentUserTenantRoleForCertificate,
  getExistingCertificateNumbers,
  invalidateCertificatesCache,
} from "@/features/certificates";
import {
  renderCertificateToDataURL,
  type RenderCertificateParams,
} from "@/lib/render/certificate-render";
import { buildSideRenderParams, type RenderValues } from "@/lib/render/build-render-params";
import { generateThumbnail } from "@/lib/utils/thumbnail";
import { formatDateString } from "@/lib/utils/certificate-formatters";
import { toIsoDate } from "@/lib/utils/excel-import";
import { autoPopulatePrestasi } from "@/lib/utils/score-predicates";
import { generatePairedXIDFilenames } from "@/lib/utils/generate-xid";
import {
  allocateCertificateNumbers,
  buildVerifyUrl,
  randomCode,
  type AllocatedNumbers,
} from "@/features/certificates/numbering";
import {
  bytesToDataUrl,
  uploadWithRetry,
  UploadRejectedError,
} from "@/features/certificates/upload";
import { layoutToCertificateDefaults } from "@/features/certificates/layout-defaults";
import {
  saveRenderData,
  saveRenderDataMany,
  type RenderDataEntry,
} from "@/features/certificates/render-data";
import { ImageLoadError } from "@/lib/render/utils/image-loader";
import { QuickGenerateParams } from "@/features/certificates/components/generate/QuickGenerateModal";

/** A rejection that will repeat for every certificate, so the batch stops instead of burning numbers. */
function isBatchFatal(err: unknown): err is UploadRejectedError | ImageLoadError {
  if (err instanceof UploadRejectedError) return [401, 403, 503].includes(err.status);
  // The server cannot serve template images (misconfigured): every row would fail the same way.
  return err instanceof ImageLoadError && err.status === 503;
}

/** One concise line per failure; the full stack adds nothing for expected errors. */
function logGenerateFailure(label: string, err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[generate] "${label}" failed: ${message}`);
}

/** Values the generator fills itself; the rest of an Excel row is template data. */
const SYSTEM_COLUMNS = new Set([
  "member_id",
  "name",
  "certificate_no",
  "issue_date",
  "expired_date",
  "description",
  "email",
  "organization",
  "phone",
  "job",
  "address",
  "city",
]);

/** Text for one Excel cell on the certificate: ISO dates follow the date format chosen in the wizard. */
function excelCellText(value: unknown, dateFormat: string): string {
  const text = value === undefined || value === null ? "" : String(value).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && toIsoDate(text)
    ? formatDateString(text, dateFormat)
    : text;
}

export type GenerateFailure = { label: string; reason: string; rowIndex?: number };

/** How a run went, for callers that show their own progress and result (the new issue page). */
export interface GenerateSummary {
  total: number;
  generated: number;
  failures: GenerateFailure[];
  warnings: string[];
  /** Rows refused before anything was issued (Excel only). */
  problems: string[];
  /** The run stopped before starting (layout missing, nothing to issue). */
  error?: string;
}

export interface GenerateRunOptions {
  /** Called after each certificate (issued or failed). */
  onProgress?: (done: number, total: number) => void;
  /** No toasts: the caller reports progress and the result itself. */
  silent?: boolean;
}

const RENDER_DATA_FLUSH_SIZE = 25;

interface BatchGenerateContext {
  skipRoleCheck?: boolean;
  skipCacheInvalidation?: boolean;
  /** Pre-fetched taken numbers for manual Excel/member inputs; updated as certificates are created. */
  existingNumbers?: Set<string>;
  /** Buffers render-data rows to be upserted in batches instead of 1 query per certificate. */
  enqueueRenderData?: (entry: RenderDataEntry) => void;
}
/** Toasts that do nothing, for silent runs. */
const quietToast = {
  loading: (..._args: unknown[]) => "" as string | number,
  dismiss: (..._args: unknown[]) => undefined,
  error: (..._args: unknown[]) => "" as string | number,
};

export function useCertificateGenerate({
  selectedTenantId,
  refresh,
  t,
}: {
  selectedTenantId: string;
  refresh: () => Promise<void>;
  t: (key: string) => string;
}) {
  const [quickGenerateOpen, setQuickGenerateOpen] = useState(false);
  const [wizardGenerateOpen, setWizardGenerateOpen] = useState(false);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [, setLoadingQuickGenData] = useState(false);

  async function loadTemplatesAndMembers() {
    if (!selectedTenantId) {
      toast.error("Pilih tenant terlebih dahulu sebelum generate sertifikat");
      return false;
    }
    const loadingToast = toast.loading("Loading templates and members...");
    try {
      setLoadingQuickGenData(true);
      const [td, md] = await Promise.all([
        getTemplatesForTenant(selectedTenantId),
        getMembersForTenant(selectedTenantId),
      ]);
      setTemplates(td.filter((t) => t.status === "ready" || !t.status));
      setMembers(md);
      toast.dismiss(loadingToast);
      return true;
    } catch {
      toast.dismiss(loadingToast);
      toast.error("Failed to load templates and members for this tenant");
      return false;
    } finally {
      setLoadingQuickGenData(false);
    }
  }

  const handleOpenQuickGenerate = async () => {
    setQuickGenerateOpen(true);
    await loadTemplatesAndMembers();
  };

  const handleOpenWizardGenerate = async () => {
    setWizardGenerateOpen(true);
    await loadTemplatesAndMembers();
  };

  const generateSingleCertificate = async (
    template: Template,
    member: Member,
    certData: {
      certificate_no: string;
      description: string;
      issue_date: string;
      expired_date: string;
      no_expiry?: boolean;
    },
    defaults: TemplateDefaults,
    dateFormat: string,
    scoreData?: Record<string, string>,
    layoutConfig?: TemplateLayoutConfig | null,
    excelRowData?: Record<string, string>,
    includeSignatures = true,
    batchName?: string,
    batchContext?: BatchGenerateContext,
  ) => {
    // Parts of the certificate that failed after the front side was ready (back side, PDF).
    const warnings: string[] = [];
    if (scoreData) scoreData = autoPopulatePrestasi(scoreData);

    let finalIssueDate = certData.issue_date?.trim();
    if (!finalIssueDate) finalIssueDate = new Date().toISOString().split("T")[0];

    // Fail fast before rendering/uploading when a manual certificate number is already taken.
    const manualNo = certData.certificate_no?.trim();
    if (manualNo && batchContext?.existingNumbers?.has(manualNo)) {
      throw new Error(`[Database Phase] Error: Certificate with number ${manualNo} already exists`);
    }

    // Template-defined numbering (e.g. "SERKOM/UBIG/JC/{SEQ:3}/{YYYY}") reserves its sequence in the
    // database, so concurrent generations never get the same number.
    let numbered: AllocatedNumbers | null = null;
    let finalCertificateNo = manualNo;
    if (!finalCertificateNo && layoutConfig?.numbering) {
      numbered = await allocateCertificateNumbers(layoutConfig.numbering, finalIssueDate);
      finalCertificateNo = numbered.certificateNo;
    }
    if (!finalCertificateNo && certData.issue_date) {
      try {
        finalCertificateNo = await generateCertificateNumber(new Date(certData.issue_date));
      } catch {
        finalCertificateNo = `CERT-${Date.now()}-${randomCode(4)}`;
      }
    }
    let finalExpiredDate = certData.expired_date?.trim();
    if (!finalExpiredDate && certData.issue_date && !certData.no_expiry) {
      const exp = new Date(certData.issue_date);
      exp.setFullYear(exp.getFullYear() + 3);
      finalExpiredDate = exp.toISOString().split("T")[0];
    }
    const finalCertData = {
      certificate_no: finalCertificateNo || certData.certificate_no,
      description: certData.description || "",
      issue_date: finalIssueDate,
      expired_date: finalExpiredDate || certData.expired_date,
    };

    const checkNumber = numbered?.checkNumber;
    // QR code and printed link point here; the short check number is preferred when the template has one.
    const verifyUrl = buildVerifyUrl(checkNumber || finalCertData.certificate_no || "");
    const numberingVars: Record<string, string> = {
      ...(numbered?.variables ?? {}),
      check_number: checkNumber ?? "",
      verify_url: verifyUrl,
      // Uppercase name for designs that print it in capitals (the canvas has no text-transform).
      nama_kapital: (member.name || "").toLocaleUpperCase("id-ID"),
    };

    const templateImageUrl = await getTemplateImageUrl(template);
    if (!templateImageUrl) throw new Error(`Template image not found for ${template.name}`);

    const renderValues: RenderValues = {
      memberName: member.name,
      // Only the values printed on the certificate; flags such as `no_expiry` are not text.
      certData: Object.fromEntries(
        Object.entries(certData).filter(([, value]) => typeof value === "string"),
      ) as Record<string, string>,
      final: {
        certificate_no: finalCertData.certificate_no || "",
        description: finalCertData.description || "",
        issue_date: finalCertData.issue_date,
        expired_date: finalCertData.expired_date || "",
      },
      dateFormat,
      excelRowData,
      scoreData,
      numberingVars,
      computed: layoutConfig?.computed,
      dateVariables: layoutConfig?.dateVariables,
    };

    const { cert: certFileName, xid } = generatePairedXIDFilenames();

    const frontRender: RenderCertificateParams = buildSideRenderParams({
      side: "certificate",
      templateId: template.id,
      templateName: template.name,
      templateImageUrl,
      textLayers: defaults.textLayers,
      photoLayers: defaults.photoLayers,
      qrLayers: layoutConfig?.certificate?.qrLayers,
      lineLayers: layoutConfig?.certificate?.lineLayers,
      values: renderValues,
      verifyUrl,
      legacyAdjustments: usesLegacyAdjustments(layoutConfig),
      includeSignatures,
    });
    const textLayers = frontRender.textLayers;
    // Set when the back side is rendered with layers; used for the PDF's second page.
    let scoreRender: RenderCertificateParams | null = null;

    const certImgDataUrl = await renderCertificateToDataURL(frontRender);
    const certThumb = await generateThumbnail(certImgDataUrl, {
      format: "webp",
      quality: 0.85,
      maxWidth: 1200,
    });

    // Phase 2: Upload front certificate image + WebP preview in parallel under the certificate's xid.
    let certImgUrl: string;
    let certThumbUrl: string;
    try {
      [certImgUrl, certThumbUrl] = await Promise.all([
        uploadWithRetry(certImgDataUrl, certFileName),
        uploadWithRetry(certThumb, `${xid}_cert.webp`),
      ]);
    } catch (uploadErr) {
      if (uploadErr instanceof UploadRejectedError) throw uploadErr;
      throw new Error(`[Upload Phase] ${String(uploadErr)}`);
    }

    // Phase 3: Render & upload optional back side and vector PDF before inserting, so all URLs are
    // saved in a single INSERT instead of 2 extra UPDATE queries per certificate.
    let scoreImgUrl: string | undefined;
    let scoreThumbUrl: string | undefined;
    if (template.score_image_url) {
      try {
        const scoreLayout = layoutConfig?.score;
        const hasBackLayers =
          Boolean(scoreLayout) &&
          ((scoreLayout?.textLayers?.length ?? 0) > 0 ||
            (scoreLayout?.photoLayers?.length ?? 0) > 0);
        let scoreImgDataUrl: string;
        if (scoreLayout && hasBackLayers) {
          scoreRender = buildSideRenderParams({
            side: "score",
            templateId: template.id,
            templateName: template.name,
            templateImageUrl: getTemplateScoreImageUrl(template) ?? template.score_image_url,
            textLayers: scoreLayout.textLayers,
            photoLayers: scoreLayout.photoLayers,
            qrLayers: scoreLayout.qrLayers,
            lineLayers: scoreLayout.lineLayers,
            values: renderValues,
            verifyUrl,
            legacyAdjustments: usesLegacyAdjustments(layoutConfig),
            includeSignatures,
          });
          scoreImgDataUrl = await renderCertificateToDataURL(scoreRender);
        } else {
          scoreImgDataUrl = await renderCertificateToDataURL({
            templateImageUrl: getTemplateScoreImageUrl(template) ?? template.score_image_url,
            textLayers: [],
            photoLayers: [],
            qrLayers: [],
            templateId: template.id,
            templateName: template.name,
          });
        }
        const scoreThumb = await generateThumbnail(scoreImgDataUrl, {
          format: "webp",
          quality: 0.85,
          maxWidth: 1200,
        });
        [scoreImgUrl, scoreThumbUrl] = await Promise.all([
          uploadWithRetry(scoreImgDataUrl, `${xid}_score.png`),
          uploadWithRetry(scoreThumb, `preview/${xid}_score.webp`),
        ]);
      } catch (err) {
        if (isBatchFatal(err)) throw err;
        console.error("⚠️ Failed to generate score/back image:", err);
        warnings.push(t("certGenerate.warnBackSide"));
      }
    }

    let pdfUrl: string | undefined;
    const pdfBackground = layoutConfig?.pdfBackground;
    if (pdfBackground?.certificate) {
      try {
        const { renderCertificatePdf } = await import("@/lib/render/pdf/certificate-pdf");
        const pages = [{ ...frontRender, background: pdfBackground.certificate }];
        if (scoreRender && pdfBackground.score) {
          pages.push({ ...scoreRender, background: pdfBackground.score });
        }
        const pdfBytes = await renderCertificatePdf(pages, {
          title: `${finalCertData.certificate_no} - ${member.name.trim()}`,
        });
        pdfUrl = await uploadWithRetry(
          await bytesToDataUrl(pdfBytes, "application/pdf"),
          `${xid}.pdf`,
        );
      } catch (err) {
        if (isBatchFatal(err)) throw err;
        console.error("⚠️ Failed to generate PDF:", err);
        warnings.push(t("certGenerate.warnPdf"));
      }
    }

    const certificateDataToSave: CreateCertificateData = {
      certificate_no: finalCertData.certificate_no,
      check_number: checkNumber,
      name: member.name.trim(),
      description: finalCertData.description.trim() || undefined,
      issue_date: finalCertData.issue_date,
      expired_date: finalCertData.expired_date || undefined,
      category: template.category || undefined,
      template_id: template.id,
      batch_name: batchName?.trim() || null,
      member_id: member.id.startsWith("temp-") ? undefined : member.id,
      tenant_id: selectedTenantId || undefined,
      xid,
      text_layers: textLayers.map((l) => {
        const b = {
          id: l.id,
          text: l.text,
          x: l.x || 0,
          y: l.y || 0,
          xPercent: l.xPercent || 0,
          yPercent: l.yPercent || 0,
          fontSize: l.fontSize,
          color: l.color,
          fontWeight: l.fontWeight || "normal",
          fontFamily: l.fontFamily || "Arial",
          maxWidth: l.maxWidth,
          lineHeight: l.lineHeight,
          letterSpacing: l.letterSpacing,
        };
        if (l.id !== "certificate_no" && l.id !== "issue_date")
          return { ...b, textAlign: l.textAlign };
        return b as any;
      }),
      merged_image: certImgUrl,
      certificate_image_url: certImgUrl,
      certificate_thumbnail_url: certThumbUrl,
      score_image_url: scoreImgUrl,
      score_thumbnail_url: scoreThumbUrl,
      pdf_url: pdfUrl,
    };

    // Phase 4: Save complete certificate record in a single INSERT.
    let savedCertificate: Awaited<ReturnType<typeof createCertificate>>;
    try {
      savedCertificate = await createCertificate(certificateDataToSave, {
        skipRoleCheck: batchContext?.skipRoleCheck,
        skipDuplicateCheck: true,
        minimalReturn: true,
        skipCacheInvalidation: batchContext?.skipCacheInvalidation,
      });
    } catch (dbErr) {
      throw new Error(`[Database Phase] ${String(dbErr)}`);
    }

    if (batchContext?.existingNumbers && savedCertificate.certificate_no) {
      batchContext.existingNumbers.add(savedCertificate.certificate_no);
    }

    // Inputs for rendering this certificate again after an edit (best effort, batched in bulk runs).
    const renderEntry: RenderDataEntry = {
      certificateId: savedCertificate.id,
      tenantId: selectedTenantId,
      data: {
        version: 1,
        layoutSavedAt: layoutConfig?.lastSavedAt ?? null,
        dateFormat,
        memberName: member.name,
        certData: renderValues.certData,
        excelRowData,
        scoreData,
        numberingVars,
        includeSignatures,
      },
    };
    if (batchContext?.enqueueRenderData) {
      batchContext.enqueueRenderData(renderEntry);
    } else {
      await saveRenderData(renderEntry.certificateId, renderEntry.tenantId, renderEntry.data);
    }

    return { certificate: savedCertificate, warnings };
  };

  function failureReason(err: unknown): string {
    if (isBatchFatal(err)) {
      if (err instanceof ImageLoadError) return t("certGenerate.templateImageUnavailable");
      return t(err.status === 401 ? "certGenerate.sessionExpired" : "certGenerate.uploadRejected");
    }
    return t("certGenerate.renderFailed");
  }

  function reportBatch(
    total: number,
    generated: number,
    failures: GenerateFailure[],
    warnings: string[],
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
   * Checks every Excel row before any certificate number is reserved, so a typo in row 40 does not
   * leave 39 numbered certificates and a gap. Dates fall back to the ones chosen in the wizard.
   */
  function prepareExcelRows(params: QuickGenerateParams) {
    const valid: Array<{
      row: Record<string, unknown>;
      name: string;
      issueDate: string;
      expiredDate: string;
    }> = [];
    const problems: string[] = [];
    const requiredColumns = [
      ...Object.entries(params.excelMainMapping ?? {}),
      ...Object.entries(params.excelScoreMapping ?? {}),
    ].filter(
      ([layerId, column]) =>
        column &&
        !["certificate_no", "issue_date", "expired_date", "description"].includes(layerId),
    );
    const fallbackIssue = params.certificateData?.issue_date || "";
    const fallbackExpiry = params.certificateData?.expired_date || "";

    (params.excelData ?? []).forEach((row, index) => {
      const at = (key: string, vars: Record<string, string> = {}) => {
        let msg = t(key).replace("{row}", String(index + 1));
        for (const [k, v] of Object.entries(vars)) msg = msg.replace(`{${k}}`, v);
        return msg;
      };
      const text = (key: string) => String(row[key] ?? "").trim();
      const name = text("name") || text("recipient");
      if (!name) {
        problems.push(at("certGenerate.rowNameEmpty"));
        return;
      }
      const rowProblems: string[] = [];
      for (const [, column] of requiredColumns) {
        if (!String(row[column] ?? "").trim()) {
          rowProblems.push(at("certGenerate.rowColumnEmpty", { name, column }));
        }
      }
      const readDate = (column: string, fallback: string) => {
        const raw = text(column);
        if (!raw) return fallback;
        const iso = toIsoDate(raw);
        if (!iso) rowProblems.push(at("certGenerate.rowDateInvalid", { name, column, value: raw }));
        return iso ?? "";
      };
      const issueDate =
        readDate("issue_date", "") ||
        readDate("date", fallbackIssue) ||
        new Date().toISOString().split("T")[0];
      const expiredDate = readDate("expired_date", "") || readDate("expiry", fallbackExpiry);
      if (rowProblems.length > 0) problems.push(...rowProblems);
      else valid.push({ row, name, issueDate, expiredDate });
    });
    return { valid, problems };
  }

  const handleQuickGenerate = async (
    params: QuickGenerateParams,
    options: GenerateRunOptions = {},
  ): Promise<GenerateSummary> => {
    const { onProgress, silent = false } = options;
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
      if (!silent) reportBatch(total, generated, failures, warnings);
    };
    const loadingToast = notify.loading(t("quickGenerate.generatingCertificates"));
    try {
      const [layoutConfig, tenantRole] = await Promise.all([
        getTemplateLayout(params.template.id),
        selectedTenantId
          ? getCurrentUserTenantRoleForCertificate(selectedTenantId)
          : Promise.resolve("verified"),
      ]);
      if (selectedTenantId && !tenantRole) {
        throw new Error("You are not a member of this tenant");
      }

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

      if (!defaults || !defaults.textLayers || defaults.textLayers.length === 0)
        throw new Error(
          "Template layout not configured. Please configure the template layout first in Templates page.",
        );

      if (params.dataSource === "member") {
        if (params.members && params.members.length > 0 && params.certificateData) {
          const total = params.members.length;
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
            skipCacheInvalidation: true,
            existingNumbers,
            enqueueRenderData: (entry) => pendingRenderData.push(entry),
          };
          try {
            for (const [memberIndex, member] of params.members.entries()) {
              try {
                const result = await generateSingleCertificate(
                  params.template,
                  member,
                  params.certificateData,
                  defaults,
                  params.dateFormat,
                  params.scoreDataMap?.[member.id],
                  layoutConfig,
                  undefined,
                  params.includeSignatures ?? true,
                  params.batchName,
                  batchContext,
                );
                generated++;
                warnings.push(...result.warnings.map((w) => `${member.name}: ${w}`));
                if (pendingRenderData.length >= RENDER_DATA_FLUSH_SIZE) {
                  await flushRenderData();
                }
                notify.loading(
                  `${t("quickGenerate.generatingCertificates")} ${generated}/${total}`,
                  {
                    id: loadingToast,
                  },
                );
              } catch (e) {
                logGenerateFailure(member.name, e);
                failures.push({
                  label: member.name,
                  reason: failureReason(e),
                  rowIndex: memberIndex,
                });
                if (isBatchFatal(e)) break;
              } finally {
                onProgress?.(++done, total);
              }
            }
          } finally {
            await flushRenderData();
            if (generated > 0) await invalidateCertificatesCache();
          }
          notify.dismiss(loadingToast);
          report(total, generated, failures, warnings);
        } else if (params.member && params.certificateData) {
          let memberScoreData: Record<string, string> | undefined;
          if (
            params.template.score_image_url &&
            layoutConfig?.score &&
            params.scoreDataMap &&
            params.member.id
          ) {
            memberScoreData = params.scoreDataMap[params.member.id];
          }
          const manualNo = params.certificateData.certificate_no?.trim();
          const existingNumbers = manualNo
            ? await getExistingCertificateNumbers([manualNo])
            : undefined;
          const result = await generateSingleCertificate(
            params.template,
            params.member,
            params.certificateData,
            defaults,
            params.dateFormat,
            memberScoreData,
            layoutConfig,
            undefined,
            params.includeSignatures ?? true,
            params.batchName,
            { skipRoleCheck: true, existingNumbers },
          );
          notify.dismiss(loadingToast);
          onProgress?.(1, 1);
          report(1, 1, [], result.warnings);
        } else {
          throw new Error("No member(s) provided for certificate generation");
        }
      } else if (params.dataSource === "excel" && params.excelData) {
        const rows = prepareExcelRows(params);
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
          skipCacheInvalidation: true,
          existingNumbers,
          enqueueRenderData: (entry) => pendingRenderData.push(entry),
        };
        try {
          for (const [index, { row, name, issueDate, expiredDate }] of rows.valid.entries()) {
            try {
              const certNo = String(row.certificate_no || row.cert_no || "");
              // Saved recipient (see useIssueRun), or a stand-in when the row could not be saved.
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
              const result = await generateSingleCertificate(
                params.template,
                tempMember,
                {
                  certificate_no: certNo,
                  description: String(row.description || ""),
                  issue_date: issueDate,
                  expired_date: expiredDate,
                  no_expiry: params.certificateData?.no_expiry,
                },
                defaults,
                params.dateFormat,
                excelScoreData,
                layoutConfig,
                excelRowData,
                params.includeSignatures ?? true,
                params.batchName,
                batchContext,
              );
              generated++;
              warnings.push(...result.warnings.map((w) => `${name}: ${w}`));
              if (pendingRenderData.length >= RENDER_DATA_FLUSH_SIZE) {
                await flushRenderData();
              }
              notify.loading(`${t("quickGenerate.generatingCertificates")} ${generated}/${total}`, {
                id: loadingToast,
              });
            } catch (e) {
              logGenerateFailure(`Excel row ${index + 1}: ${name}`, e);
              const rawIndex = params.excelData ? params.excelData.indexOf(row) : index;
              failures.push({
                label: name,
                reason: failureReason(e),
                rowIndex: rawIndex >= 0 ? rawIndex : index,
              });
              if (isBatchFatal(e)) break;
            } finally {
              onProgress?.(++done, total);
            }
          }
        } finally {
          await flushRenderData();
          if (generated > 0) await invalidateCertificatesCache();
        }
        notify.dismiss(loadingToast);
        report(total, generated, failures, warnings);
      }
      await refresh();
    } catch (error: unknown) {
      summary.error = error instanceof Error ? error.message : "Failed to generate certificate";
      notify.dismiss(loadingToast);
      notify.error(error instanceof Error ? error.message : "Failed to generate certificate", {
        duration: 3000,
      });
    }
    return summary;
  };

  return {
    quickGenerateOpen,
    setQuickGenerateOpen,
    wizardGenerateOpen,
    setWizardGenerateOpen,
    templates,
    members,
    handleOpenQuickGenerate,
    handleOpenWizardGenerate,
    handleQuickGenerate,
  };
}
