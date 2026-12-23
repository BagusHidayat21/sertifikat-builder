/**
 * Bulk re-renders issued certificates from their stored `certificate_render_data` and the
 * template's latest `layout_config`, overwriting existing Storage files so certificate numbers,
 * XIDs, QR codes, and `/verify/...` URLs remain unchanged.
 */

import { getTemplatesByIds, type Template } from "@/features/templates";
import { RENDER_DATA_FLUSH_SIZE } from "./generate-helpers";
import { updateCertificate } from "./mutations";
import { inNumberOrder } from "./print-plan";
import { getCertificatesByIds } from "./queries";
import { getRenderDataMany, saveRenderDataMany, type RenderDataEntry } from "./render-data";
import { rerenderBlocker, rerenderCertificate } from "./rerender";

export interface BulkRerenderFailure {
  id: string;
  number: string;
  reason: string;
}

export interface BulkRerenderResult {
  updated: number;
  skipped: string[];
  failed: BulkRerenderFailure[];
  aborted: boolean;
}

export async function rerenderCertificatesBatch(
  certificateIds: readonly string[],
  callbacks?: {
    onProgress?: (done: number, total: number) => void;
    signal?: AbortSignal;
  },
): Promise<BulkRerenderResult> {
  const certificates = inNumberOrder(await getCertificatesByIds(certificateIds));
  const total = certificates.length;
  if (total === 0) {
    return { updated: 0, skipped: [], failed: [], aborted: false };
  }

  const templateIds = [
    ...new Set(certificates.map((c) => c.template_id).filter(Boolean)),
  ] as string[];
  const [renderDataMap, templateList] = await Promise.all([
    getRenderDataMany(certificates.map((c) => c.id)),
    templateIds.length > 0 ? getTemplatesByIds(templateIds) : Promise.resolve([] as Template[]),
  ]);
  const templates = new Map(templateList.map((tpl) => [tpl.id, tpl]));

  let updated = 0;
  let done = 0;
  const skipped: string[] = [];
  const failed: BulkRerenderFailure[] = [];
  const pendingRenderData: RenderDataEntry[] = [];
  const flushRenderData = async () => {
    if (pendingRenderData.length === 0) return;
    await saveRenderDataMany(pendingRenderData.splice(0, pendingRenderData.length));
  };
  let aborted = false;

  callbacks?.onProgress?.(0, total);

  try {
    for (const certificate of certificates) {
      if (callbacks?.signal?.aborted) {
        aborted = true;
        break;
      }

      const renderData = renderDataMap.get(certificate.id) ?? null;
      const template = templates.get(certificate.template_id ?? "") ?? null;
      const layout = template?.layout_config ?? null;
      const blocker = rerenderBlocker({ renderData, template, layout });

      if (blocker || !renderData || !template || !layout) {
        skipped.push(certificate.certificate_no);
        done += 1;
        callbacks?.onProgress?.(done, total);
        continue;
      }

      try {
        const rendered = await rerenderCertificate({
          certificate,
          template,
          layout,
          renderData,
          edits: {
            certificate_no: certificate.certificate_no,
            name: certificate.name,
            description: certificate.description ?? "",
            issue_date: certificate.issue_date,
            expired_date: certificate.expired_date ?? "",
          },
        });

        await updateCertificate(certificate.id, {
          certificate_image_url: rendered.certificate_image_url,
          certificate_thumbnail_url: rendered.certificate_thumbnail_url,
          score_image_url: rendered.score_image_url,
          score_thumbnail_url: rendered.score_thumbnail_url,
          pdf_url: rendered.pdf_url,
        });

        pendingRenderData.push({
          certificateId: certificate.id,
          tenantId: certificate.tenant_id,
          data: {
            ...rendered.renderData,
            layoutSavedAt: layout.lastSavedAt,
          },
        });
        if (pendingRenderData.length >= RENDER_DATA_FLUSH_SIZE) {
          await flushRenderData();
        }

        updated += 1;
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        console.error(
          `[certificates] bulk rerender failed for ${certificate.certificate_no}:`,
          err,
        );
        failed.push({ id: certificate.id, number: certificate.certificate_no, reason });
      } finally {
        done += 1;
        callbacks?.onProgress?.(done, total);
      }
    }
  } finally {
    await flushRenderData();
  }

  return { updated, skipped, failed, aborted };
}
