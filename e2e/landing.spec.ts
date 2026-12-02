import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { en } from "../src/contexts/language/translations/en";
import { id } from "../src/contexts/language/translations/id";

const heading = (page: import("@playwright/test").Page) => page.getByRole("heading", { level: 1 });

test.describe("landing page", () => {
  test("renders in Indonesian by default, on the server", async ({ page, request }) => {
    const html = await (await request.get("/")).text();
    expect(html).toContain(id["landing.hero.title"]);
    expect(html).toContain('"@type":"SoftwareApplication"');

    await page.goto("/");
    await expect(page).toHaveTitle(id["landing.meta.title"]);
    await expect(heading(page)).toHaveText(id["landing.hero.title"]);
    await expect(page.locator("html")).toHaveAttribute("lang", "id");
  });

  test("uses the language cookie", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "ecert-language", value: "en", url: baseURL! }]);
    await page.goto("/");
    await expect(heading(page)).toHaveText(en["landing.hero.title"]);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("switching language re-renders the page and remembers the choice", async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await page.getByRole("button", { name: id["site.language.switch"] }).click();
    await expect(heading(page)).toHaveText(en["landing.hero.title"]);
    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === "ecert-language")?.value).toBe("en");
  });

  test("the certificate check sends the query to the search page", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel(id["landing.verify.label"]).fill("ABC123");
    await page.getByRole("button", { name: id["landing.verify.submit"], exact: true }).click();
    await expect(page).toHaveURL(/\/search\?q=ABC123$/);
  });

  test("'Try it free' opens the sign-up form", async ({ page }) => {
    await page.goto("/");
    await page.locator("#hero-title").waitFor();
    await page
      .getByRole("main")
      .getByRole("button", { name: id["site.account.signUp"] })
      .first()
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("fits a phone screen and has a working menu", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBe(0);

    await page.getByRole("button", { name: id["site.nav.openMenu"] }).click();
    const menu = page.getByRole("dialog");
    await expect(menu.getByRole("link", { name: id["site.nav.faq"] })).toBeVisible();
  });

  for (const theme of ["light", "dark"] as const) {
    test(`has no serious accessibility problems (${theme})`, async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem("ecert-theme", value), theme);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/");
      await expect(page.locator("html")).toHaveClass(theme === "dark" ? /dark/ : /^(?!.*dark)/);

      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const serious = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(
        serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
      ).toEqual([]);
    });
  }
});
