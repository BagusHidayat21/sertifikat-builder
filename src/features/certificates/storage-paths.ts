/**
 * Object paths inside the `certificates` bucket from the URLs stored on a certificate. Only
 * public-storage URLs of that bucket count; anything else (older relative paths, other buckets,
 * "..") is ignored, so a crafted value cannot point the removal elsewhere.
 */
export function storagePathsOf(urls: (string | null | undefined)[]): string[] {
  const paths = new Set<string>();
  for (const url of urls) {
    if (!url) continue;
    const match = /\/storage\/v1\/object\/public\/certificates\/([^?#]+)/.exec(url);
    if (!match) continue;
    let path: string;
    try {
      path = decodeURIComponent(match[1]);
    } catch {
      continue;
    }
    if (path.split("/").some((part) => part === ".." || part === "")) continue;
    paths.add(path);
  }
  return [...paths];
}
