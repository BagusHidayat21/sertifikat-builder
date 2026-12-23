"use client";

import { useEffect, useMemo, useState } from "react";
import { checkDuplicateCertificateNumbers } from "../actions/issuance";

/**
 * Checks whether any certificate numbers from the uploaded sheet already exist in the org.
 * Extracted from StepReview to keep the review step readable and cleanly cancellable.
 */
export function useDuplicateNumberCheck(
  slug: string,
  fromSheet: boolean,
  certNoColumn: string | undefined,
  sheetRows: Record<string, string>[],
): string[] {
  const [dupState, setDupState] = useState<{ key: string; items: string[] }>({
    key: "",
    items: [],
  });

  const sheetCertNumbers = useMemo(() => {
    if (!fromSheet || !certNoColumn) return [];
    return [
      ...new Set(sheetRows.map((row) => String(row[certNoColumn] ?? "").trim()).filter(Boolean)),
    ];
  }, [fromSheet, certNoColumn, sheetRows]);

  const numbersKey = `${slug}:${sheetCertNumbers.join(",")}`;
  useEffect(() => {
    if (sheetCertNumbers.length === 0) return;
    let cancelled = false;
    void checkDuplicateCertificateNumbers(slug, sheetCertNumbers).then((res) => {
      if (!cancelled && res.ok) setDupState({ key: numbersKey, items: res.duplicates });
    });
    return () => {
      cancelled = true;
    };
  }, [slug, numbersKey, sheetCertNumbers]);

  return sheetCertNumbers.length > 0 && dupState.key === numbersKey ? dupState.items : [];
}
