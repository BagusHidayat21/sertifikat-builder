/** Triggers a browser file download for an in-memory Blob and revokes the object URL later. */
export function saveBlob(blob: Blob, fileName: string, revokeDelayMs = 10_000): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Some browsers start the download after the click returns: release the bytes a little later.
  setTimeout(() => URL.revokeObjectURL(objectUrl), revokeDelayMs);
}

/** Downloads a (CORS-readable) URL as a file with the given name. */
export async function downloadFile(url: string, fileName: string): Promise<void> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Failed to fetch file: ${resp.status}`);
  saveBlob(await resp.blob(), fileName);
}

/** Saves bytes made in the browser (a generated PDF or ZIP) as a file download. */
export function saveBytes(bytes: Uint8Array, fileName: string, type = "application/pdf"): void {
  saveBlob(new Blob([bytes as BlobPart], { type }), fileName);
}
