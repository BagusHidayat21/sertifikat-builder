import { authFetch } from "@/lib/api/auth-fetch";

export function bytesToDataUrl(bytes: Uint8Array, mime: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(new Blob([bytes as BlobPart], { type: mime }));
  });
}

/** The server refused the upload (session, permission or server config): retrying cannot help. */
export class UploadRejectedError extends Error {
  constructor(readonly status: number) {
    super(`Upload rejected with HTTP ${status}`);
  }
}

/**
 * Upload image data to Supabase Storage via the API route. An existing file with the same name is
 * overwritten (the route upserts). Retries up to `maxAttempts` times on transient network failures
 * so a single bad TCP packet doesn't cost the user their entire batch.
 */
export async function uploadWithRetry(
  imageData: string,
  fileName: string,
  maxAttempts = 3,
): Promise<string> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const resp = await authFetch("/api/upload-to-storage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageData, fileName }),
      });
      if ((resp.status >= 400 && resp.status < 500) || resp.status === 503) {
        throw new UploadRejectedError(resp.status);
      }
      if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${await resp.text()}`);
      const r = await resp.json();
      if (!r.success) throw new Error(r.error ?? "Upload returned success=false");
      return r.url as string;
    } catch (err) {
      if (err instanceof UploadRejectedError) throw err;
      lastError = err;
      if (attempt < maxAttempts) {
        // Exponential back-off: 500ms, 1000ms, 2000ms …
        await new Promise((res) => setTimeout(res, 500 * attempt));
      }
    }
  }
  throw new Error(
    `Failed to upload "${fileName}" after ${maxAttempts} attempts: ${String(lastError)}`,
  );
}
