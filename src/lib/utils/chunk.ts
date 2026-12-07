/**
 * Safe batch size for PostgREST `.in("id", ...)` filters on UUID columns.
 *
 * Each UUID is 36 characters plus a comma (37 chars, or 39 when URL-encoded). 20 UUIDs keep the
 * filter under ~800 characters (~1 KB total URL with selects), well below reverse-proxy URI limits
 * (2–4 KB) that otherwise fail with CORS-less 414/400 responses (`TypeError: Failed to fetch`).
 */
export const POSTGREST_IN_CHUNK = 20;

/** Splits `items` into contiguous slices of at most `size` elements. */
export function chunkArray<T>(items: readonly T[], size: number): T[][] {
  if (!Number.isInteger(size) || size < 1) {
    throw new RangeError(`Chunk size must be a positive integer, got ${size}`);
  }
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

/**
 * Processes `items` in chunks of `size`, running up to `concurrency` chunks at once while
 * preserving the original chunk order in the returned array.
 */
export async function mapInChunks<T, R>(
  items: readonly T[],
  size: number,
  concurrency: number,
  worker: (chunk: T[], chunkIndex: number, totalChunks: number) => Promise<R>,
): Promise<R[]> {
  const chunks = chunkArray(items, size);
  if (chunks.length === 0) return [];
  const limit = Math.max(1, Math.min(Math.floor(concurrency) || 1, chunks.length));
  const results = new Array<R>(chunks.length);
  let nextIndex = 0;

  async function run(): Promise<void> {
    while (true) {
      const current = nextIndex++;
      if (current >= chunks.length) return;
      results[current] = await worker(chunks[current], current, chunks.length);
    }
  }

  await Promise.all(Array.from({ length: limit }, () => run()));
  return results;
}
