/**
 * Shared render + parallel upload helpers used by both initial certificate generation and
 * edit/bulk rerendering, keeping signature filtering and upload concurrency consistent.
 */
import {
  renderCertificateToDataURL,
  type RenderCertificateParams,
} from "@/lib/render/certificate-render";
import { filterPhotoLayers } from "@/lib/render/utils/template-asset-url";
import { generateThumbnail } from "@/lib/utils/thumbnail";
import type { TemplateLayoutConfig } from "@/types/template-layout";
import { bytesToDataUrl, uploadWithRetry } from "./upload";

export const THUMBNAIL_OPTIONS = { format: "webp", quality: 0.85, maxWidth: 1200 } as const;

/** True when a layout side has at least one text layer or visible photo layer (honoring `includeSignatures`). */
export function sideHasRenderableLayers(
  side: TemplateLayoutConfig["score"] | undefined,
  includeSignatures: boolean,
): boolean {
  if (!side) return false;
  if ((side.textLayers?.length ?? 0) > 0) return true;
  return filterPhotoLayers(side.photoLayers, includeSignatures).length > 0;
}

export interface RenderedPdfInput {
  front: RenderCertificateParams;
  back: RenderCertificateParams | null;
  pdfBackground: NonNullable<TemplateLayoutConfig["pdfBackground"]>;
  title: string;
}

/** Renders the optional vector PDF from already-built front/back render params. */
export async function renderCertificatePdfDataUrl(input: RenderedPdfInput): Promise<string | null> {
  if (!input.pdfBackground.certificate) return null;
  const { renderCertificatePdf } = await import("@/lib/render/pdf/certificate-pdf");
  const pages = [{ ...input.front, background: input.pdfBackground.certificate }];
  if (input.back && input.pdfBackground.score) {
    pages.push({ ...input.back, background: input.pdfBackground.score });
  }
  const bytes = await renderCertificatePdf(pages, { title: input.title });
  return bytesToDataUrl(bytes, "application/pdf");
}

/** Renders a side canvas to PNG data URL + WebP preview thumbnail. */
export async function renderSideWithThumbnail(
  params: RenderCertificateParams,
): Promise<{ png: string; thumb: string }> {
  const png = await renderCertificateToDataURL(params);
  const thumb = await generateThumbnail(png, THUMBNAIL_OPTIONS);
  return { png, thumb };
}

export interface UploadAssetTargets {
  tenantId: string;
  frontPng: { dataUrl: string; path: string };
  frontThumb: { dataUrl: string; path: string };
  backPng?: { dataUrl: string; path: string };
  backThumb?: { dataUrl: string; path: string };
  pdf?: { dataUrl: string; path: string };
}

export interface UploadedAssetUrls {
  certificate_image_url: string;
  certificate_thumbnail_url: string;
  score_image_url?: string;
  score_thumbnail_url?: string;
  pdf_url?: string;
}

/** Uploads all prepared certificate assets in parallel via `Promise.all` (tenant-verified on server). */
export async function uploadCertificateAssets(
  targets: UploadAssetTargets,
): Promise<UploadedAssetUrls> {
  const tasks: Promise<void>[] = [];
  const result: Partial<UploadedAssetUrls> = {};

  tasks.push(
    uploadWithRetry(targets.frontPng.dataUrl, targets.frontPng.path, targets.tenantId).then(
      (url) => {
        result.certificate_image_url = url;
      },
    ),
  );
  tasks.push(
    uploadWithRetry(targets.frontThumb.dataUrl, targets.frontThumb.path, targets.tenantId).then(
      (url) => {
        result.certificate_thumbnail_url = url;
      },
    ),
  );
  if (targets.backPng) {
    tasks.push(
      uploadWithRetry(targets.backPng.dataUrl, targets.backPng.path, targets.tenantId).then(
        (url) => {
          result.score_image_url = url;
        },
      ),
    );
  }
  if (targets.backThumb) {
    tasks.push(
      uploadWithRetry(targets.backThumb.dataUrl, targets.backThumb.path, targets.tenantId).then(
        (url) => {
          result.score_thumbnail_url = url;
        },
      ),
    );
  }
  if (targets.pdf) {
    tasks.push(
      uploadWithRetry(targets.pdf.dataUrl, targets.pdf.path, targets.tenantId).then((url) => {
        result.pdf_url = url;
      }),
    );
  }

  await Promise.all(tasks);
  return result as UploadedAssetUrls;
}
