/**
 * Validates file signatures (magic bytes) so renamed HTML/scripts cannot masquerade as
 * allowed images or PDFs in public storage buckets.
 */
export function hasValidMagicBytes(buffer: Buffer, ext: string): boolean {
  const normalized = ext.trim().toLowerCase().replace(/^\./, "");

  if (normalized === "pdf") {
    return buffer.length >= 5 && buffer.subarray(0, 5).toString("latin1") === "%PDF-";
  }

  if (normalized === "png") {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  if (normalized === "jpg" || normalized === "jpeg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (normalized === "webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("latin1") === "RIFF" &&
      buffer.subarray(8, 12).toString("latin1") === "WEBP"
    );
  }

  return false;
}
