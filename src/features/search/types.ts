/** One row of the public search results: only what a result card shows. */
export interface SearchResult {
  id: string;
  certificate_no: string;
  name: string;
  issue_date: string;
  expired_date: string | null;
  category: string | null;
  certificate_thumbnail_url: string | null;
  certificate_image_url: string | null;
  members: { name?: string | null; organization?: string | null } | null;
  templates: { category?: string | null; orientation?: string | null } | null;
}
