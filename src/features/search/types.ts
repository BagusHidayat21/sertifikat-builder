/** One row of the public search results: only what the list shows. */
export interface SearchResult {
  id: string;
  certificate_no: string;
  name: string;
  issue_date: string;
  category: string | null;
  certificate_thumbnail_url: string | null;
  certificate_image_url: string | null;
  members: { name?: string | null; organization?: string | null } | null;
}
