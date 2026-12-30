"use client";

import { useState } from "react";
import { toast } from "sonner";

type SelectAllResult = { ok: true; ids: string[] } | { ok: false };

interface UseSelectAllMatchesOptions {
  fetchIds: () => Promise<SelectAllResult>;
  onSelect: (ids: string[]) => void;
  errorMessage: string;
  logContext?: string;
}

/**
 * Shared loader for "Select all N matching items" controls in list selection toolbars.
 */
export function useSelectAllMatches({
  fetchIds,
  onSelect,
  errorMessage,
  logContext,
}: UseSelectAllMatchesOptions) {
  const [loadingAll, setLoadingAll] = useState(false);

  async function selectAllMatches() {
    if (loadingAll) return;
    setLoadingAll(true);
    try {
      const result = await fetchIds();
      if (!result.ok) {
        toast.error(errorMessage);
        return;
      }
      onSelect(result.ids);
    } catch (error) {
      if (logContext) {
        console.error(logContext, error);
      }
      toast.error(errorMessage);
    } finally {
      setLoadingAll(false);
    }
  }

  return { loadingAll, selectAllMatches };
}
