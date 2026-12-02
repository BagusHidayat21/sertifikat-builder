import "server-only";

import { cache } from "react";
import { createPublicServerClient } from "@/lib/supabase/server";
import { SEARCH_PAGE_SIZE, sanitizeSearchTerm } from "./service";
import type { SearchResult } from "./types";

/**
 * Data Access Layer for the public search (/search). Server only: import it from Server
 * Components and never re-export it from index.ts.
 *
 * Runs as anon, so row level security only returns certificates marked public. The column list
 * is short on purpose: a results list needs no member contact data.
 */
const RESULT_SELECT = `
  id,
  certificate_no,
  name,
  issue_date,
  category,
  certificate_thumbnail_url,
  certificate_image_url,
  members:members(name, organization)
`;

export interface SearchPage {
  results: SearchResult[];
  total: number;
}

/** Certificates whose number or recipient name contains `term`, newest first, one page at a time. */
export const searchPublicCertificates = cache(
  async (term: string, page: number): Promise<SearchPage> => {
    const clean = sanitizeSearchTerm(term);
    if (!clean) return { results: [], total: 0 };

    const from = (page - 1) * SEARCH_PAGE_SIZE;
    const pattern = `%${clean}%`;
    const { data, error, count } = await createPublicServerClient()
      .from("certificates")
      .select(RESULT_SELECT, { count: "exact" })
      .eq("is_public", true)
      .or(`certificate_no.ilike.${pattern},name.ilike.${pattern}`)
      .order("issue_date", { ascending: false })
      .order("id", { ascending: true })
      .range(from, from + SEARCH_PAGE_SIZE - 1)
      .overrideTypes<SearchResult[], { merge: false }>();

    if (error) throw new Error(`Certificate search failed: ${error.message}`);
    return { results: data ?? [], total: count ?? 0 };
  },
);
