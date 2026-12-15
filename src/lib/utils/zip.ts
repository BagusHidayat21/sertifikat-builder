/**
 * Minimal, zero-dependency STORE-mode (method 0) ZIP archive builder with IEEE CRC32 and UTF-8
 * filenames (`0x0800` flag). Suitable for bundling already-compressed PDFs, PNGs, and WebPs.
 */

export interface ZipEntryInput {
  name: string;
  data: Uint8Array;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Sanitizes a base filename and extension for safe extraction across Windows, macOS, and Linux. */
export function safeZipEntryName(base: string, ext: string): string {
  const cleanExt = ext.replace(/^\.+/, "").replace(/[^a-zA-Z0-9]/g, "") || "bin";
  const cleaned = base
    .normalize("NFKC")
    .replace(/[/\\:*?"<>|\x00-\x1f]+/g, "-")
    .replace(/\s+/g, " ")
    .replace(/^[.\s-]+|[.\s-]+$/g, "")
    .slice(0, 140);
  return `${cleaned || "sertifikat"}.${cleanExt}`;
}

function deduplicateNames(
  entries: readonly ZipEntryInput[],
): Array<{ nameBytes: Uint8Array; data: Uint8Array }> {
  const encoder = new TextEncoder();
  const seen = new Map<string, number>();

  return entries.map((entry) => {
    const raw = entry.name.trim() || "file";
    const key = raw.toLowerCase();
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);

    let uniqueName = raw;
    if (count > 0) {
      const dot = raw.lastIndexOf(".");
      uniqueName =
        dot > 0 ? `${raw.slice(0, dot)} (${count + 1})${raw.slice(dot)}` : `${raw} (${count + 1})`;
    }

    return {
      nameBytes: encoder.encode(uniqueName),
      data: entry.data,
    };
  });
}

function dosTimeDate(now: Date): { time: number; date: number } {
  const year = Math.max(1980, now.getFullYear());
  const time =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const date =
    (((year - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);
  return { time, date };
}

/** Builds a valid ZIP archive byte array using STORE compression (no deflate overhead). */
export function buildZip(entries: readonly ZipEntryInput[], now = new Date()): Uint8Array {
  const prepared = deduplicateNames(entries);
  const { time, date } = dosTimeDate(now);

  let localTotal = 0;
  let centralTotal = 0;
  const records: Array<{
    nameBytes: Uint8Array;
    data: Uint8Array;
    crc: number;
    offset: number;
  }> = [];

  for (const item of prepared) {
    records.push({
      nameBytes: item.nameBytes,
      data: item.data,
      crc: crc32(item.data),
      offset: localTotal,
    });
    localTotal += 30 + item.nameBytes.length + item.data.length;
    centralTotal += 46 + item.nameBytes.length;
  }

  const out = new Uint8Array(localTotal + centralTotal + 22);
  const view = new DataView(out.buffer);
  let pos = 0;

  for (const rec of records) {
    view.setUint32(pos, 0x04034b50, true); // Local file header signature
    view.setUint16(pos + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(pos + 6, 0x0800, true); // UTF-8 filename flag
    view.setUint16(pos + 8, 0, true); // Compression method: 0 (STORE)
    view.setUint16(pos + 10, time, true);
    view.setUint16(pos + 12, date, true);
    view.setUint32(pos + 14, rec.crc, true);
    view.setUint32(pos + 18, rec.data.length, true);
    view.setUint32(pos + 22, rec.data.length, true);
    view.setUint16(pos + 26, rec.nameBytes.length, true);
    view.setUint16(pos + 28, 0, true); // Extra field length
    out.set(rec.nameBytes, pos + 30);
    out.set(rec.data, pos + 30 + rec.nameBytes.length);
    pos += 30 + rec.nameBytes.length + rec.data.length;
  }

  const centralOffset = pos;
  for (const rec of records) {
    view.setUint32(pos, 0x02014b50, true); // Central directory file header
    view.setUint16(pos + 4, 20, true); // Version made by
    view.setUint16(pos + 6, 20, true); // Version needed
    view.setUint16(pos + 8, 0x0800, true); // UTF-8 flag
    view.setUint16(pos + 10, 0, true); // Compression: STORE
    view.setUint16(pos + 12, time, true);
    view.setUint16(pos + 14, date, true);
    view.setUint32(pos + 16, rec.crc, true);
    view.setUint32(pos + 20, rec.data.length, true);
    view.setUint32(pos + 24, rec.data.length, true);
    view.setUint16(pos + 28, rec.nameBytes.length, true);
    view.setUint16(pos + 30, 0, true);
    view.setUint16(pos + 32, 0, true);
    view.setUint16(pos + 34, 0, true);
    view.setUint16(pos + 36, 0, true);
    view.setUint32(pos + 38, 0, true);
    view.setUint32(pos + 42, rec.offset, true);
    out.set(rec.nameBytes, pos + 46);
    pos += 46 + rec.nameBytes.length;
  }

  // End of central directory record
  view.setUint32(pos, 0x06054b50, true);
  view.setUint16(pos + 4, 0, true);
  view.setUint16(pos + 6, 0, true);
  view.setUint16(pos + 8, records.length, true);
  view.setUint16(pos + 10, records.length, true);
  view.setUint32(pos + 12, centralTotal, true);
  view.setUint32(pos + 16, centralOffset, true);
  view.setUint16(pos + 20, 0, true);

  return out;
}
