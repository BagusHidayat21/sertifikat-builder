import { THEME_STORAGE_KEY } from "./theme";

/**
 * Applies the saved theme before the first paint, so dark-mode visitors never see a white flash.
 * Rendered in <head> of the root layout (pattern from Next.js "Preventing flash before hydration").
 */
export function ThemeInitScript() {
  const script = `(function(){try{if(localStorage.getItem("${THEME_STORAGE_KEY}")==="dark")document.documentElement.classList.add("dark")}catch(e){}})()`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
