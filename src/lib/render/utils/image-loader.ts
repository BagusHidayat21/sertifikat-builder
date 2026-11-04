/** An image could not be loaded. `status` is the HTTP status when the server answered, else undefined. */
export class ImageLoadError extends Error {
  constructor(
    readonly source: string,
    readonly status?: number,
  ) {
    super(
      status
        ? `Image request failed with HTTP ${status} (${describeSource(source)})`
        : `Image could not be loaded (${describeSource(source)})`,
    );
    this.name = "ImageLoadError";
  }
}

/** Short, log-friendly form of a URL: never dumps a data: URI or a long encoded query. */
function describeSource(src: string): string {
  if (src.startsWith("data:")) return "data URI";
  if (src.startsWith("blob:")) return "blob URL";
  try {
    const url = new URL(src, "http://local");
    const inner = url.searchParams.get("path");
    const file = (inner ?? url.pathname).split("/").pop() || url.pathname;
    return `${url.pathname.startsWith("/api/") ? url.pathname : ""} ${file}`.trim();
  } catch {
    return "unknown source";
  }
}

/** The browser hides why an <img> failed; ask the server so the error can say 503 vs 404. */
async function probeStatus(src: string): Promise<number | undefined> {
  if (!/^(https?:)?\/\//i.test(src) && !src.startsWith("/")) return undefined;
  try {
    const res = await fetch(src, { method: "HEAD", cache: "no-store" });
    return res.ok ? undefined : res.status;
  } catch {
    return undefined;
  }
}

/**
 * Load image from URL
 */
export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      // Make sure the pixels are decoded before the first drawImage, so a large template is
      // never painted half-ready. decode() can reject for formats that do not need it (e.g. SVG).
      const decoded = typeof img.decode === "function" ? img.decode() : Promise.resolve();
      void decoded.catch(() => undefined).then(() => resolve(img));
    };
    img.onerror = () => {
      void probeStatus(url).then((status) => reject(new ImageLoadError(url, status)));
    };
    img.src = url;
  });
}
