/**
 * Re-render a certificate after its fields were edited: front, back and PDF are rendered again from
 * the stored render data plus the edits, and overwrite the files at the same storage paths (so
 * links, QR codes and emailed URLs keep working; viewers append ?v=<updated_at> to bust caches).
 *
 * Everything is rendered in memory first and uploaded afterwards, so a render failure never leaves
 * some files overwritten and others not.
 */

import { getTemplateImageUrl, getTemplateScoreImageUrl, type Template } from "@/features/templates";
import {
  buildSideRenderParams,
  type RenderValues,
  type TextLayerSource,
} from "@/lib/render/build-render-params";
import {
  renderCertificate,
  renderCertificateToDataURL,
  type RenderCertificateParams,
} from "@/lib/render/certificate-render";
import { autoPopulatePrestasi } from "@/lib/utils/score-predicates";
import { generateThumbnail } from "@/lib/utils/thumbnail";
import { filterPhotoLayers } from "@/lib/render/utils/template-asset-url";
import { usesLegacyAdjustments, type TemplateLayoutConfig } from "@/types/template-layout";
import { layoutToCertificateDefaults } from "./layout-defaults";
import { buildVerifyUrl } from "./numbering";
import { storagePathOf } from "./storage-paths";
import type { Certificate, CertificateRenderData, UpdateCertificateData } from "./types";
import { bytesToDataUrl, uploadWithRetry } from "./upload";

export interface RerenderEdits {
  certificate_no: string;
  name: string;
  description: string;
  issue_date: string;
  expired_date: string;
  /** Optional overrides for custom/score fields stored in `certificate_render_data`. */
  customValues?: Record<string, string>;
}

export interface RerenderInput {
  certificate: Pick<
    Certificate,
    | "id"
    | "tenant_id"
    | "xid"
    | "public_id"
    | "check_number"
    | "certificate_image_url"
    | "certificate_thumbnail_url"
    | "score_image_url"
    | "score_thumbnail_url"
    | "pdf_url"
  >;
  template: Template;
  layout: TemplateLayoutConfig;
  renderData: CertificateRenderData;
  edits: RerenderEdits;
  /** Override whether digital signatures are drawn (defaults to renderData.includeSignatures ?? true). */
  includeSignatures?: boolean;
}

/** Why a certificate cannot be rendered again. Null means it can. */
export type RerenderBlocker = "no-render-data" | "no-template" | "no-layout";

export function rerenderBlocker(args: {
  renderData: CertificateRenderData | null;
  template: Template | null;
  layout: TemplateLayoutConfig | null;
}): RerenderBlocker | null {
  if (!args.renderData) return "no-render-data";
  if (!args.template) return "no-template";
  const defaults = layoutToCertificateDefaults(args.template, args.layout);
  if (!defaults || defaults.textLayers.length === 0) return "no-layout";
  return null;
}

/** True when the template's layout was saved again after the certificate was issued. */
export function layoutChangedSince(
  renderData: CertificateRenderData,
  layout: TemplateLayoutConfig,
): boolean {
  return !!renderData.layoutSavedAt && renderData.layoutSavedAt !== layout.lastSavedAt;
}

/** Any stored input equal to the old name follows the new name (e.g. an Excel `nama` column). */
function followName(
  map: Record<string, string> | undefined,
  oldName: string,
  newName: string,
): Record<string, string> | undefined {
  if (!map) return map;
  const old = oldName.trim();
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(map)) {
    out[key] = typeof value === "string" && value.trim() === old ? newName : value;
  }
  return out;
}

export interface RerenderPlan {
  front: RenderCertificateParams;
  /** Null when the template has no back side. */
  back: RenderCertificateParams | null;
  /** The back has layers; without them it is the plain image and gets no PDF page. */
  backHasLayers: boolean;
  /** The render data to store after a successful save (name changes applied). */
  renderData: CertificateRenderData;
}

export async function buildRerenderPlan(input: RerenderInput): Promise<RerenderPlan> {
  const { certificate, template, layout, renderData, edits } = input;
  const name = edits.name.trim();

  const defaults = layoutToCertificateDefaults(template, layout);
  if (!defaults) throw new Error("Template layout not configured");

  let certData = followName(renderData.certData, renderData.memberName, name) ?? {};
  let excelRowData = followName(renderData.excelRowData, renderData.memberName, name);
  let scoreData = followName(renderData.scoreData, renderData.memberName, name);
  const checkNumber = certificate.check_number || renderData.numberingVars.check_number || "";
  const verifyUrl = buildVerifyUrl(certificate.check_number || edits.certificate_no);
  const numberingVars: Record<string, string> = {
    ...renderData.numberingVars,
    check_number: checkNumber,
    verify_url: verifyUrl,
    nama_kapital: name.toLocaleUpperCase("id-ID"),
  };

  if (edits.customValues) {
    const hasExcel = Boolean(excelRowData);
    const nextExcel = excelRowData ? { ...excelRowData } : undefined;
    const nextScore = scoreData ? { ...scoreData } : undefined;
    const nextCert = { ...certData };

    for (const [key, rawValue] of Object.entries(edits.customValues)) {
      const value = rawValue.trim();
      if (Object.prototype.hasOwnProperty.call(numberingVars, key)) {
        numberingVars[key] = value;
      }
      if (nextScore && Object.prototype.hasOwnProperty.call(nextScore, key)) {
        if (value) nextScore[key] = value;
        else delete nextScore[key];
      }
      if (nextExcel && (hasExcel || Object.prototype.hasOwnProperty.call(nextExcel, key))) {
        if (value) nextExcel[key] = value;
        else delete nextExcel[key];
      }
      if (!hasExcel || Object.prototype.hasOwnProperty.call(nextCert, key)) {
        if (value) nextCert[key] = value;
        else delete nextCert[key];
      }
    }

    certData = nextCert;
    excelRowData = nextExcel;
    scoreData = nextScore ? autoPopulatePrestasi(nextScore) : nextScore;
  }

  const values: RenderValues = {
    memberName: name,
    certData,
    final: {
      certificate_no: edits.certificate_no,
      description: edits.description,
      issue_date: edits.issue_date,
      expired_date: edits.expired_date,
    },
    dateFormat: renderData.dateFormat,
    excelRowData,
    scoreData,
    numberingVars,
    computed: layout?.computed,
    dateVariables: layout?.dateVariables,
  };

  const templateImageUrl = await getTemplateImageUrl(template);
  if (!templateImageUrl) throw new Error(`Template image not found for ${template.name}`);
  const legacyAdjustments = usesLegacyAdjustments(layout);
  const includeSignatures = input.includeSignatures ?? renderData.includeSignatures ?? true;

  const front = buildSideRenderParams({
    side: "certificate",
    templateId: template.id,
    templateName: template.name,
    templateImageUrl,
    textLayers: defaults.textLayers as TextLayerSource[],
    photoLayers: defaults.photoLayers,
    qrLayers: layout.certificate?.qrLayers,
    lineLayers: layout.certificate?.lineLayers,
    values,
    verifyUrl,
    legacyAdjustments,
    includeSignatures,
  });

  let back: RenderCertificateParams | null = null;
  let backHasLayers = false;
  if (template.score_image_url) {
    const scoreLayout = layout.score;
    backHasLayers =
      Boolean(scoreLayout) &&
      (scoreLayout!.textLayers.length > 0 ||
        filterPhotoLayers(scoreLayout!.photoLayers, includeSignatures).length > 0);
    back = backHasLayers
      ? buildSideRenderParams({
          side: "score",
          templateId: template.id,
          templateName: template.name,
          templateImageUrl: getTemplateScoreImageUrl(template) ?? template.score_image_url,
          textLayers: scoreLayout!.textLayers,
          photoLayers: scoreLayout!.photoLayers,
          qrLayers: scoreLayout!.qrLayers,
          lineLayers: scoreLayout!.lineLayers,
          values,
          verifyUrl,
          legacyAdjustments,
          includeSignatures,
        })
      : {
          templateImageUrl: getTemplateScoreImageUrl(template) ?? template.score_image_url,
          textLayers: [],
          photoLayers: [],
          qrLayers: [],
          templateId: template.id,
          templateName: template.name,
        };
  }

  return {
    front,
    back,
    backHasLayers,
    renderData: {
      ...renderData,
      memberName: name,
      certData,
      excelRowData,
      scoreData,
      numberingVars,
    },
  };
}

export interface RerenderPreview {
  front: string;
  back: string | null;
  /** Ids of text layers wider than the area the layout gives them. */
  overflowLayerIds: string[];
}

/** Draws both sides for the edit dialog's live preview. JPEG keeps it quick; nothing is uploaded. */
export async function renderRerenderPreview(plan: RerenderPlan): Promise<RerenderPreview> {
  const front = await renderCertificate(plan.front);
  const overflow = front.boxes.filter((b) => b.kind === "text" && b.overflow).map((b) => b.id);
  const back = plan.back ? await renderCertificate(plan.back) : null;
  if (back)
    overflow.push(...back.boxes.filter((b) => b.kind === "text" && b.overflow).map((b) => b.id));
  return {
    front: front.canvas.toDataURL("image/jpeg", 0.85),
    back: back ? back.canvas.toDataURL("image/jpeg", 0.85) : null,
    overflowLayerIds: overflow,
  };
}

/** Storage path of a stored file in `certificates`; the fallback names a brand-new file. */
function storageName(url: string | null | undefined, fallback: string): string {
  return storagePathOf(url) ?? fallback;
}

export type RerenderResult = Pick<
  UpdateCertificateData,
  | "certificate_image_url"
  | "certificate_thumbnail_url"
  | "score_image_url"
  | "score_thumbnail_url"
  | "pdf_url"
> & { renderData: CertificateRenderData };

export async function rerenderCertificate(input: RerenderInput): Promise<RerenderResult> {
  const { certificate, layout } = input;
  const plan = await buildRerenderPlan(input);
  const xid = certificate.xid || certificate.public_id;
  const thumbOptions = { format: "webp", quality: 0.85, maxWidth: 1200 } as const;

  // 1) Render everything in memory.
  const frontPng = await renderCertificateToDataURL(plan.front);
  const frontThumb = await generateThumbnail(frontPng, thumbOptions);
  let backPng: string | null = null;
  let backThumb: string | null = null;
  if (plan.back) {
    backPng = await renderCertificateToDataURL(plan.back);
    backThumb = await generateThumbnail(backPng, thumbOptions);
  }
  let pdf: string | null = null;
  const pdfBackground = layout.pdfBackground;
  if (pdfBackground?.certificate) {
    const { renderCertificatePdf } = await import("@/lib/render/pdf/certificate-pdf");
    const pages = [{ ...plan.front, background: pdfBackground.certificate }];
    if (plan.back && plan.backHasLayers && pdfBackground.score) {
      pages.push({ ...plan.back, background: pdfBackground.score });
    }
    const bytes = await renderCertificatePdf(pages, {
      title: `${input.edits.certificate_no} - ${plan.renderData.memberName}`,
    });
    pdf = await bytesToDataUrl(bytes, "application/pdf");
  }

  // 2) Upload over the existing paths (tenant-checked on the server).
  const tenantId = certificate.tenant_id;
  if (!tenantId) throw new Error("Certificate is missing tenant_id");
  const result: RerenderResult = { renderData: plan.renderData };
  result.certificate_image_url = await uploadWithRetry(
    frontPng,
    storageName(certificate.certificate_image_url, `${xid}_cert.png`),
    tenantId,
  );
  result.certificate_thumbnail_url = await uploadWithRetry(
    frontThumb,
    storageName(certificate.certificate_thumbnail_url, `${xid}_cert.webp`),
    tenantId,
  );
  if (backPng && backThumb) {
    result.score_image_url = await uploadWithRetry(
      backPng,
      storageName(certificate.score_image_url, `${xid}_score.png`),
      tenantId,
    );
    result.score_thumbnail_url = await uploadWithRetry(
      backThumb,
      storageName(certificate.score_thumbnail_url, `preview/${xid}_score.webp`),
      tenantId,
    );
  }
  if (pdf) {
    result.pdf_url = await uploadWithRetry(
      pdf,
      storageName(certificate.pdf_url, `${xid}.pdf`),
      tenantId,
    );
  }
  return result;
}
