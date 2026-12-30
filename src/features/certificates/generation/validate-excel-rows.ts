import { toIsoDate } from "@/lib/utils/excel-import";
import type { IssueGenerateParams } from "../types";

export interface PreparedExcelRow {
  row: Record<string, unknown>;
  name: string;
  issueDate: string;
  expiredDate: string;
}

/**
 * Validates every Excel row before any certificate number is reserved, so a typo in row 40 does
 * not leave 39 numbered certificates and a sequence gap. Dates fall back to wizard defaults.
 */
export function prepareExcelRows(
  params: IssueGenerateParams,
  t: (key: string) => string,
): { valid: PreparedExcelRow[]; problems: string[] } {
  const valid: PreparedExcelRow[] = [];
  const problems: string[] = [];
  const requiredColumns = [
    ...Object.entries(params.excelMainMapping ?? {}),
    ...Object.entries(params.excelScoreMapping ?? {}),
  ].filter(
    ([layerId, column]) =>
      column && !["certificate_no", "issue_date", "expired_date", "description"].includes(layerId),
  );
  const fallbackIssue = params.certificateData?.issue_date || "";
  const fallbackExpiry = params.certificateData?.expired_date || "";
  const seenNumbers = new Map<string, number>();

  (params.excelData ?? []).forEach((row, index) => {
    const at = (key: string, vars: Record<string, string> = {}) => {
      let msg = t(key).replace("{row}", String(index + 1));
      for (const [k, v] of Object.entries(vars)) msg = msg.replace(`{${k}}`, v);
      return msg;
    };
    const text = (key: string) => String(row[key] ?? "").trim();
    const name = text("name") || text("recipient");
    if (!name) {
      problems.push(at("certGenerate.rowNameEmpty"));
      return;
    }
    const rowProblems: string[] = [];
    const manualNo = text("certificate_no") || text("cert_no");
    if (manualNo) {
      const firstRow = seenNumbers.get(manualNo);
      if (firstRow !== undefined) {
        rowProblems.push(
          at("certGenerate.rowDuplicateNumber", {
            name,
            number: manualNo,
            firstRow: String(firstRow),
          }),
        );
      } else {
        seenNumbers.set(manualNo, index + 1);
      }
    }
    for (const [, column] of requiredColumns) {
      if (!String(row[column] ?? "").trim()) {
        rowProblems.push(at("certGenerate.rowColumnEmpty", { name, column }));
      }
    }
    const readDate = (column: string, fallback: string) => {
      const raw = text(column);
      if (!raw) return fallback;
      const iso = toIsoDate(raw);
      if (!iso) rowProblems.push(at("certGenerate.rowDateInvalid", { name, column, value: raw }));
      return iso ?? "";
    };
    const issueDate =
      readDate("issue_date", "") ||
      readDate("date", fallbackIssue) ||
      new Date().toISOString().split("T")[0];
    const expiredDate = readDate("expired_date", "") || readDate("expiry", fallbackExpiry);
    if (rowProblems.length > 0) problems.push(...rowProblems);
    else valid.push({ row, name, issueDate, expiredDate });
  });
  return { valid, problems };
}
