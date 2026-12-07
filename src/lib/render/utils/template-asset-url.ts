/**
 * Pure helpers for template photo/signature layers:
 * 1) Routes public `templates`-bucket URLs of our Supabase through the same-origin
 *    `/api/template-image` proxy so browser `<canvas>` rendering never fails CORS.
 * 2) Filters photo layers by `visible` and optional `includeSignatures` toggle.
 */

const TEMPLATES_PREFIX = "/storage/v1/object/public/templates/";

function isOwnSupabaseOrigin(url: URL, configuredSupabaseUrl?: string): boolean {
  const own = configuredSupabaseUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (own) {
    try {
      if (url.origin === new URL(own).origin) return true;
    } catch {
      // Ignore malformed env value and fall through to *.supabase.co check.
    }
  }
  return url.hostname.endsWith(".supabase.co");
}

/**
 * Rewrites a public `templates`-bucket URL on our Supabase to `/api/template-image?path=...&bucket=templates`.
 * Data URIs, blob URLs, relative paths, other buckets, and external URLs are returned unchanged.
 */
export function proxiedTemplateAssetUrl(rawUrl: string, configuredSupabaseUrl?: string): string {
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) return rawUrl;
  try {
    const url = new URL(rawUrl);
    if (!isOwnSupabaseOrigin(url, configuredSupabaseUrl)) return rawUrl;
    if (!url.pathname.startsWith(TEMPLATES_PREFIX)) return rawUrl;
    const objectPath = decodeURIComponent(url.pathname.slice(TEMPLATES_PREFIX.length));
    if (!objectPath) return rawUrl;
    return `/api/template-image?path=${encodeURIComponent(objectPath)}&bucket=templates`;
  } catch {
    return rawUrl;
  }
}

export interface SignatureFilterableLayer {
  type?: string;
  visible?: boolean;
}

/**
 * Returns photo layers that should be drawn: hides any layer with `visible === false`, and hides
 * `type === "signature"` layers when `includeSignatures` is `false`.
 */
export function filterPhotoLayers<T extends SignatureFilterableLayer>(
  layers: readonly T[] | undefined,
  includeSignatures = true,
): T[] {
  if (!layers || layers.length === 0) return [];
  return layers.filter((layer) => {
    if (layer.visible === false) return false;
    if (!includeSignatures && layer.type === "signature") return false;
    return true;
  });
}

/** True when a template layout has at least one visible `signature` layer on front or back. */
export function hasSignatureLayers(
  layout:
    | {
        certificate?: { photoLayers?: readonly SignatureFilterableLayer[] };
        score?: { photoLayers?: readonly SignatureFilterableLayer[] };
      }
    | null
    | undefined,
): boolean {
  const front = layout?.certificate?.photoLayers ?? [];
  const back = layout?.score?.photoLayers ?? [];
  return [...front, ...back].some((layer) => layer.type === "signature" && layer.visible !== false);
}
