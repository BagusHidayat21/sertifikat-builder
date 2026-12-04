/** Downloads a (CORS-readable) URL as a file with the given name. */
export async function downloadFile(url: string, fileName: string): Promise<void> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Failed to fetch file: ${resp.status}`);
  const objectUrl = URL.createObjectURL(await resp.blob());
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}

/** Saves bytes made in the browser (a generated PDF) as a file download. */
export function saveBytes(bytes: Uint8Array, fileName: string, type = "application/pdf"): void {
  const objectUrl = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Some browsers start the download after the click returns: release the bytes a little later.
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
}
