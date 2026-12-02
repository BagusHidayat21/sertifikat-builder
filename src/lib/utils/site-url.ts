const DEV_FALLBACK = "http://localhost:3000";

/**
 * Public origin of this app, from NEXT_PUBLIC_APP_URL (see .env.example), without a trailing
 * slash. Falls back to localhost when the variable is missing or not a valid http(s) URL, so
 * metadata, robots.txt and sitemap.xml still build in development.
 */
export function getSiteUrl(raw: string | undefined = process.env.NEXT_PUBLIC_APP_URL): string {
  if (!raw) return DEV_FALLBACK;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return DEV_FALLBACK;
    return url.origin;
  } catch {
    return DEV_FALLBACK;
  }
}
