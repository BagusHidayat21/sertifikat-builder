import type { ReactNode } from "react";
import { getT } from "@/contexts/language/server";
import { ListSearchForm } from "./ListSearchForm";

interface ListSearchProps {
  /** Current search text. */
  q: string;
  placeholder: string;
  /** URL query parameter name for the search input (defaults to `"q"`). */
  paramName?: string;
  /** Hidden fields to keep (filters). */
  keep?: Record<string, string | undefined>;
  /** True when any filter (dropdown, batch, status, etc.) is active alongside or without `q`. */
  hasActiveFilters?: boolean;
  /** Route to navigate to when clearing all active search and filters. */
  resetHref?: string;
  /** Keep search + compact child trigger (e.g. Filter drawer button) on one row from `sm` up. */
  singleRow?: boolean;
  /** Filters or buttons next to the search box. */
  children?: ReactNode;
}

/**
 * Search box of a list: a GET form enhanced with debounced live search and instant filter changes
 * (no Enter required). Keeps the search in the URL (?q=), starts again at page 1, and still works
 * as a plain GET form before JavaScript loads.
 */
export async function ListSearch({
  q,
  placeholder,
  paramName = "q",
  keep = {},
  hasActiveFilters = false,
  resetHref,
  singleRow = false,
  children,
}: ListSearchProps) {
  const t = await getT();
  return (
    <ListSearchForm
      q={q}
      placeholder={placeholder}
      paramName={paramName}
      clearLabel={t("app.list.clearSearch")}
      resetLabel={t("app.list.resetFilters")}
      keep={keep}
      hasActiveFilters={hasActiveFilters}
      resetHref={resetHref}
      singleRow={singleRow}
    >
      {children}
    </ListSearchForm>
  );
}
