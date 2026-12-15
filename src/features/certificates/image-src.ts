import type { Certificate } from "./types";

/**
 * Resolves a stored certificate file URL (image or PDF) and appends `?v=<updated_at>` so an
 * overwritten file is not served from a stale cache.
 */
export function certificateAssetSrc(
  url: string | null | undefined,
  updatedAt: string | null | undefined,
): string | null {
  if (!url) return null;
  let src = url;
  if (!/^https?:\/\//i.test(src) && !src.startsWith("/") && !src.startsWith("data:"))
    src = `/${src}`;
  if (src.startsWith("/") && typeof window !== "undefined") src = `${window.location.origin}${src}`;
  if (updatedAt) src = `${src}${src.includes("?") ? "&" : "?"}v=${new Date(updatedAt).getTime()}`;
  return src;
}

/**
 * Absolute URL of a stored certificate image, with ?v=<updated_at> so an overwritten file is not
 * served from a stale cache. Null when the certificate has no image on that side.
 */
export function certificateImageSrc(
  cert: Pick<Certificate, "certificate_image_url" | "score_image_url" | "updated_at"> | null,
  side: "certificate" | "score",
): string | null {
  if (!cert) return null;
  const url = side === "certificate" ? cert.certificate_image_url : cert.score_image_url;
  return certificateAssetSrc(url, cert.updated_at);
}
