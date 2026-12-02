import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export type Theme = "light" | "dark";

/** Opens `path` in the given theme (with reduced motion, so nothing is mid-animation). */
export async function gotoInTheme(page: Page, path: string, theme: Theme) {
  await page.addInitScript((value) => localStorage.setItem("ecert-theme", value), theme);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(path);
  await expect(page.locator("html")).toHaveClass(theme === "dark" ? /dark/ : /^(?!.*dark)/);
}

/** Fails with the list of serious and critical WCAG 2 A/AA problems on the page. */
export async function expectNoSeriousA11yProblems(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(
    serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
  ).toEqual([]);
}
