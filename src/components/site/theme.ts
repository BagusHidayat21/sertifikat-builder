/**
 * Light/dark theme of the site. The choice lives in localStorage under the same key the older
 * pages use, so it is kept when moving between them. Without a saved choice the site is light.
 * The `dark` class on <html> switches the colour tokens in site.css.
 */
export const THEME_STORAGE_KEY = "ecert-theme";

export function toggleTheme() {
  const root = document.documentElement;
  const dark = !root.classList.contains("dark");
  root.classList.toggle("dark", dark);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, dark ? "dark" : "light");
  } catch {}
}
