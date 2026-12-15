/**
 * Downloads individual certificate PDFs (or PNGs when no PDF exists) into a single ZIP archive.
 */

import { mapInChunks } from "@/lib/utils/chunk";
import { buildZip, safeZipEntryName, type ZipEntryInput } from "@/lib/utils/zip";
import { certificateAssetSrc } from "./image-src";
import { inNumberOrder } from "./print-plan";
import { getCertificatesByIds } from "./queries";

const FETCH_CONCURRENCY = 4;

export interface ZipDownloadResult {
  total: number;
  downloaded: number;
  failed: number;
  aborted: boolean;
}

export function zipArchiveFileName(label: string): string {
  const safe = label
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${safe || "sertifikat"}.zip`;
}

export async function downloadCertificatesZip(
  certificateIds: readonly string[],
  label: string,
  callbacks?: {
    onProgress?: (done: number, total: number) => void;
    signal?: AbortSignal;
  },
): Promise<ZipDownloadResult> {
  const certificates = inNumberOrder(await getCertificatesByIds(certificateIds));
  const total = certificates.length;
  if (total === 0) return { total: 0, downloaded: 0, failed: 0, aborted: false };

  let done = 0;
  let failed = 0;
  const entries: Array<ZipEntryInput | null> = new Array(total).fill(null);
  callbacks?.onProgress?.(0, total);

  await mapInChunks(
    certificates.map((cert, index) => ({ cert, index })),
    1,
    FETCH_CONCURRENCY,
    async ([{ cert, index }]) => {
      if (callbacks?.signal?.aborted) return;
      const rawUrl = cert.pdf_url || cert.certificate_image_url;
      const ext = cert.pdf_url ? "pdf" : "png";
      const src = certificateAssetSrc(rawUrl, cert.updated_at);
      if (!src) {
        failed += 1;
        done += 1;
        callbacks?.onProgress?.(done, total);
        return;
      }

      try {
        const res = await fetch(src, { signal: callbacks?.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const bytes = new Uint8Array(await res.arrayBuffer());
        entries[index] = {
          name: safeZipEntryName(`${cert.certificate_no} - ${cert.name}`, ext),
          data: bytes,
        };
      } catch (err) {
        if (callbacks?.signal?.aborted) return;
        console.error(`[certificates] zip fetch failed for ${cert.certificate_no}:`, err);
        failed += 1;
      } finally {
        if (!callbacks?.signal?.aborted) {
          done += 1;
          callbacks?.onProgress?.(done, total);
        }
      }
    },
  );

  if (callbacks?.signal?.aborted) {
    return {
      total,
      downloaded: entries.filter(Boolean).length,
      failed,
      aborted: true,
    };
  }

  const validEntries = entries.filter((entry): entry is ZipEntryInput => entry !== null);
  if (validEntries.length > 0) {
    const zipBytes = buildZip(validEntries);
    const copy = new Uint8Array(zipBytes.length);
    copy.set(zipBytes);
    const blob = new Blob([copy], { type: "application/zip" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = zipArchiveFileName(label);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  return {
    total,
    downloaded: validEntries.length,
    failed,
    aborted: false,
  };
}
