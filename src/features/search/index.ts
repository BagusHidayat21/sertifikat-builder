/**
 * Public certificate search (/search). Server data access lives in ./server (import it directly
 * from Server Components, never from here).
 */
export { FindNumberGuide } from "./components/FindNumberGuide";
export { SearchAnswer } from "./components/SearchAnswer";
export { SearchHero } from "./components/SearchHero";
export { SearchMatchesList } from "./components/SearchMatchesList";
export { SearchResults } from "./components/SearchResults";
export { parsePage, parseSearchQuery, SEARCH_PAGE_SIZE } from "./service";
export type { SearchQuery } from "./service";
export type { SearchResult } from "./types";
