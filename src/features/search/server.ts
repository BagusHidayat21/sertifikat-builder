import "server-only";

import { cache } from "react";
import { createPublicServerClient } from "@/lib/supabase/server";
import { SEARCH_PAGE_SIZE, nameFilterValue } from "./service";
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
  expired_date,
  category,
  certificate_thumbnail_url,
  certificate_image_url,
  members:members(name, organization),
  templates(category, orientation)
`;

export interface SearchPage {
  results: SearchResult[];
  total: number;
}

/**
 * Public certificates issued to exactly this name (letter case ignored), newest first.
 * Exact on purpose: a part of a name ("Putri") must not list everyone who has it.
 */
export const searchPublicCertificatesByName = cache(
  async (name: string, page: number): Promise<SearchPage> => {
    const value = nameFilterValue(name);
    if (!value) return { results: [], total: 0 };

    const from = (page - 1) * SEARCH_PAGE_SIZE;
    const { data, error, count } = await createPublicServerClient()
      .from("certificates")
      .select(RESULT_SELECT, { count: "exact" })
      .eq("is_public", true)
      .ilike("name", value)
      .order("issue_date", { ascending: false })
      .order("id", { ascending: true })
      .range(from, from + SEARCH_PAGE_SIZE - 1)
      .overrideTypes<SearchResult[], { merge: false }>();

    if (error) throw new Error(`Certificate search failed: ${error.message}`);
    return { results: data ?? [], total: count ?? 0 };
  },
);
