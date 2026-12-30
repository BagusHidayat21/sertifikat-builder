/**
 * Runtime-safe helpers for unpacking PostgREST joined relations and generic rows
 * without `as unknown as` double casts.
 */

export function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** Extracts the first joined object from a PostgREST relation (either single object or 1-element array). */
export function pickRelation(value: unknown): Record<string, unknown> | null {
  if (Array.isArray(value)) return asRecord(value[0]);
  return asRecord(value);
}

/** Extracts a string property from an embedded PostgREST relation, or `null` when absent. */
export function relationString(value: unknown, key: string): string | null {
  const rel = pickRelation(value);
  const field = rel?.[key];
  return typeof field === "string" ? field : null;
}

/** Extracts PostgREST `relation(count)` aggregate count (`[{ count: N }]` or `{ count: N }`). */
export function relationCount(value: unknown): number {
  const rel = pickRelation(value);
  const count = rel?.count;
  return typeof count === "number" && Number.isFinite(count) ? count : 0;
}
