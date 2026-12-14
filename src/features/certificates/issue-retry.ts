import type { QuickGenerateParams } from "./components/generate/QuickGenerateModal";

const MAX_BATCH_NAME_LENGTH = 120;

/**
 * Turns an uploaded spreadsheet filename into a clean, editable default batch name.
 * Example: `"peserta_serkom-smkn4_2026.xlsx"` -> `"peserta serkom smkn4 2026"`.
 */
export function suggestBatchNameFromFilename(fileName: string): string {
  const base = fileName
    .trim()
    .replace(/\.(xlsx|xls|csv)$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return base.slice(0, MAX_BATCH_NAME_LENGTH).trimEnd();
}

/**
 * Builds a narrower `QuickGenerateParams` containing only the failed row/member indices from a
 * previous run so the operator can retry failures without duplicating already-issued certificates.
 */
export function buildRetryGenerateParams(
  previous: QuickGenerateParams,
  failedIndices: readonly (number | undefined)[],
): { params: QuickGenerateParams; total: number } | null {
  const uniqueIndices = [
    ...new Set(
      failedIndices.filter(
        (i): i is number => typeof i === "number" && Number.isInteger(i) && i >= 0,
      ),
    ),
  ].sort((a, b) => a - b);

  if (uniqueIndices.length === 0) return null;

  if (previous.excelData && previous.excelData.length > 0) {
    const failedRows = uniqueIndices
      .map((i) => previous.excelData?.[i])
      .filter((row): row is Record<string, unknown> => Boolean(row));
    if (failedRows.length === 0) return null;
    return {
      params: { ...previous, excelData: failedRows },
      total: failedRows.length,
    };
  }

  if (previous.members && previous.members.length > 0) {
    const failedMembers = uniqueIndices
      .map((i) => previous.members?.[i])
      .filter((member): member is NonNullable<QuickGenerateParams["members"]>[number] =>
        Boolean(member),
      );
    if (failedMembers.length === 0) return null;
    return {
      params: { ...previous, members: failedMembers },
      total: failedMembers.length,
    };
  }

  return null;
}
