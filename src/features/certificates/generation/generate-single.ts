import type { Member } from "@/features/members";
import { getTemplateImageUrl, getTemplateScoreImageUrl, type Template } from "@/features/templates";
import type { TemplateDefaults } from "@/lib/constants/template-defaults";
import { buildSideRenderParams, type RenderValues } from "@/lib/render/build-render-params";
import type { RenderCertificateParams } from "@/lib/render/certificate-render";
import { generatePairedXIDFilenames } from "@/lib/utils/generate-xid";
import { autoPopulatePrestasi } from "@/lib/utils/score-predicates";
import { usesLegacyAdjustments, type TemplateLayoutConfig } from "@/types/template-layout";
import { type BatchGenerateContext, isBatchFatal } from "../generate-helpers";
import { createCertificate, InsufficientCreditsError, PromoInvalidError } from "../mutations";
import type { CreateCertificateData } from "../types";
import {
  allocateCertificateNumbers,
  buildVerifyUrl,
  randomCode,
  type AllocatedNumbers,
} from "../numbering";
import {
  renderCertificatePdfDataUrl,
  renderSideWithThumbnail,
  sideHasRenderableLayers,
} from "../render-assets";
import { saveRenderData, type RenderDataEntry } from "../render-data";
import { generateCertificateNumber } from "../service";
import { uploadWithRetry, UploadRejectedError } from "../upload";

export interface GenerateSingleInput {
  tenantId: string;
  template: Template;
  member: Member;
  certData: {
    certificate_no: string;
    description: string;
    issue_date: string;
    expired_date: string;
    no_expiry?: boolean;
  };
  defaults: TemplateDefaults;
  dateFormat: string;
  scoreData?: Record<string, string>;
  layoutConfig?: TemplateLayoutConfig | null;
  excelRowData?: Record<string, string>;
  includeSignatures?: boolean;
  batchName?: string;
  batchContext?: BatchGenerateContext;
  t: (key: string) => string;
}

export async function generateSingleCertificate(input: GenerateSingleInput) {
  const {
    tenantId,
    template,
    member,
    certData,
    defaults,
    dateFormat,
    layoutConfig,
    excelRowData,
    includeSignatures = true,
    batchName,
    batchContext,
    t,
  } = input;

  const warnings: string[] = [];
  const scoreData = input.scoreData ? autoPopulatePrestasi(input.scoreData) : undefined;

  let finalIssueDate = certData.issue_date?.trim();
  if (!finalIssueDate) finalIssueDate = new Date().toISOString().split("T")[0];

  const manualNo = certData.certificate_no?.trim();
  if (manualNo && batchContext?.existingNumbers?.has(manualNo)) {
    throw new Error(`[Database Phase] Error: Certificate with number ${manualNo} already exists`);
  }

  let numbered: AllocatedNumbers | null = null;
  let finalCertificateNo = manualNo;
  if (!finalCertificateNo && layoutConfig?.numbering) {
    numbered = await allocateCertificateNumbers(layoutConfig.numbering, finalIssueDate);
    finalCertificateNo = numbered.certificateNo;
  }
  if (!finalCertificateNo && finalIssueDate) {
    try {
      finalCertificateNo = await generateCertificateNumber(new Date(finalIssueDate), {
        id: tenantId,
        code: batchContext?.tenantCode,
      });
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
  const verifyUrl = buildVerifyUrl(checkNumber || finalCertData.certificate_no || "");
  const numberingVars: Record<string, string> = {
    ...(numbered?.variables ?? {}),
    check_number: checkNumber ?? "",
    verify_url: verifyUrl,
    nama_kapital: (member.name || "").toLocaleUpperCase("id-ID"),
  };

  const templateImageUrl = getTemplateImageUrl(template);
  if (!templateImageUrl) throw new Error(`Template image not found for ${template.name}`);

  const renderValues: RenderValues = {
    memberName: member.name,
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

  // Phase 1 & 2: render front + thumbnail and upload in parallel.
  const front = await renderSideWithThumbnail(frontRender);
  let certImgUrl: string;
  let certThumbUrl: string;
  try {
    [certImgUrl, certThumbUrl] = await Promise.all([
      uploadWithRetry(front.png, certFileName, tenantId),
      uploadWithRetry(front.thumb, `${xid}_cert.webp`, tenantId),
    ]);
  } catch (uploadErr) {
    if (uploadErr instanceof UploadRejectedError) throw uploadErr;
    throw new Error(`[Upload Phase] ${String(uploadErr)}`);
  }

  // Phase 3: optional back side + vector PDF (uses unified sideHasRenderableLayers helper).
  let scoreRender: RenderCertificateParams | null = null;
  let scoreImgUrl: string | undefined;
  let scoreThumbUrl: string | undefined;
  if (template.score_image_url) {
    try {
      const scoreLayout = layoutConfig?.score;
      const backUrl = getTemplateScoreImageUrl(template) ?? template.score_image_url;
      if (scoreLayout && sideHasRenderableLayers(scoreLayout, includeSignatures)) {
        scoreRender = buildSideRenderParams({
          side: "score",
          templateId: template.id,
          templateName: template.name,
          templateImageUrl: backUrl,
          textLayers: scoreLayout.textLayers,
          photoLayers: scoreLayout.photoLayers,
          qrLayers: scoreLayout.qrLayers,
          lineLayers: scoreLayout.lineLayers,
          values: renderValues,
          verifyUrl,
          legacyAdjustments: usesLegacyAdjustments(layoutConfig),
          includeSignatures,
        });
      }
      const back = await renderSideWithThumbnail(
        scoreRender ?? {
          templateImageUrl: backUrl,
          textLayers: [],
          photoLayers: [],
          qrLayers: [],
          templateId: template.id,
          templateName: template.name,
        },
      );
      [scoreImgUrl, scoreThumbUrl] = await Promise.all([
        uploadWithRetry(back.png, `${xid}_score.png`, tenantId),
        uploadWithRetry(back.thumb, `preview/${xid}_score.webp`, tenantId),
      ]);
    } catch (err) {
      if (isBatchFatal(err)) throw err;
      console.error("Failed to generate score/back image:", err);
      warnings.push(t("certGenerate.warnBackSide"));
    }
  }

  let pdfUrl: string | undefined;
  if (layoutConfig?.pdfBackground?.certificate) {
    try {
      const pdfDataUrl = await renderCertificatePdfDataUrl({
        front: frontRender,
        back: scoreRender,
        pdfBackground: layoutConfig.pdfBackground,
        title: `${finalCertData.certificate_no} - ${member.name.trim()}`,
      });
      if (pdfDataUrl) {
        pdfUrl = await uploadWithRetry(pdfDataUrl, `${xid}.pdf`, tenantId);
      }
    } catch (err) {
      if (isBatchFatal(err)) throw err;
      console.error("Failed to generate PDF:", err);
      warnings.push(t("certGenerate.warnPdf"));
    }
  }

  const certificateDataToSave: CreateCertificateData = {
    certificate_no: finalCertData.certificate_no,
    check_number: checkNumber,
    name: member.name.trim(),
    description: finalCertData.description.trim() || undefined,
    issue_date: finalIssueDate,
    expired_date: finalExpiredDate || undefined,
    category: template.category || undefined,
    template_id: template.id,
    batch_name: batchName?.trim() || null,
    member_id: member.id.startsWith("temp-") ? undefined : member.id,
    tenant_id: tenantId || undefined,
    xid,
    text_layers: frontRender.textLayers.map((l) => {
      const base = {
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
      return l.id !== "certificate_no" && l.id !== "issue_date"
        ? { ...base, textAlign: l.textAlign }
        : base;
    }),
    merged_image: certImgUrl,
    certificate_image_url: certImgUrl,
    certificate_thumbnail_url: certThumbUrl,
    score_image_url: scoreImgUrl,
    score_thumbnail_url: scoreThumbUrl,
    pdf_url: pdfUrl,
  };

  let savedCertificate: Awaited<ReturnType<typeof createCertificate>>;
  try {
    savedCertificate = await createCertificate(certificateDataToSave, {
      skipRoleCheck: batchContext?.skipRoleCheck,
      skipDuplicateCheck: true,
      minimalReturn: true,
      idempotencyKey: `${tenantId}:${xid}`,
      promoCode: batchContext?.promoCode,
    });
  } catch (dbErr) {
    if (dbErr instanceof InsufficientCreditsError || dbErr instanceof PromoInvalidError) {
      throw dbErr;
    }
    throw new Error(`[Database Phase] ${String(dbErr)}`);
  }

  if (batchContext?.existingNumbers && savedCertificate.certificate_no) {
    batchContext.existingNumbers.add(savedCertificate.certificate_no);
  }

  const renderEntry: RenderDataEntry = {
    certificateId: savedCertificate.id,
    tenantId,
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
}
