/** Escape text before interpolating it into HTML (emails). */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Strip CR/LF so user text cannot inject email headers. */
export function stripCrlf(s: string): string {
  return s.replace(/[\r\n]+/g, " ").trim();
}
