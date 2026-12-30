import { expect, test } from "@playwright/test";
import { id } from "../src/contexts/language/translations/id";
import { expectNoSeriousA11yProblems, gotoInTheme } from "./support/a11y";

const heading = (page: import("@playwright/test").Page) => page.getByRole("heading", { level: 1 });

test.describe("guest pages", () => {
  for (const [path, title, h1] of [
    ["/faq", id["faqPage.metaTitle"], id["faqPage.title"]],
    ["/about", id["aboutPage.metaTitle"], id["aboutPage.hero.title"]],
    ["/search", id["searchPage.metaTitle"], id["searchPage.title"]],
  ] as const) {
    test(`${path} is rendered on the server with its title`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveTitle(`${title} | Certivo.cloud`);
      await expect(heading(page)).toHaveText(h1);
    });
  }

  test("the header marks the current page", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/faq");
    const nav = page.getByRole("navigation", { name: id["site.nav.main"] });
    await expect(nav.getByRole("link", { name: id["site.nav.faq"] })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  });

  test("the FAQ links to each group of questions", async ({ page }) => {
    await page.goto("/faq");
    for (const anchor of ["penerima", "penerbit", "akun"]) {
      await expect(page.locator(`#${anchor}`)).toBeAttached();
    }
  });

  test("the FAQ search filters the questions and opens the matches", async ({ page }) => {
    await page.goto("/faq");
    const search = page.getByRole("searchbox", { name: id["faqPage.searchLabel"] });
    await search.fill("kata sandi");
    await expect(page.getByText(id["faqPage.password.q"])).toBeVisible();
    await expect(page.getByText(id["faqPage.password.a"])).toBeVisible();
    await expect(page.getByText(id["faqPage.email.q"])).toHaveCount(0);

    await search.fill("zzqxjvw");
    await expect(page.getByRole("status")).toHaveText(
      id["faqPage.searchEmpty"].replace("{term}", "zzqxjvw"),
    );
    await page.getByRole("button", { name: id["faqPage.searchClear"] }).click();
    await expect(page.getByText(id["faqPage.email.q"])).toBeVisible();
  });

  test("the phone footer keeps its link groups side by side", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/about");
    const tops = await page
      .getByRole("contentinfo")
      .getByRole("heading", { level: 2 })
      .evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().top)));
    expect(tops.length).toBeGreaterThan(1);
    expect(new Set(tops).size).toBe(1);
  });

  test("old addresses move to the new pages", async ({ request }) => {
    const categories = await request.get("/categories", { maxRedirects: 0 });
    expect(categories.status()).toBe(308);
    expect(categories.headers().location).toMatch(/\/search$/);

    const certificate = await request.get("/certificate/ABC-1", { maxRedirects: 0 });
    expect(certificate.status()).toBe(308);
    expect(certificate.headers().location).toMatch(/\/cek\/ABC-1$/);
  });

  test("unknown routes answer 404 with the not-found screen", async ({ page }) => {
    const response = await page.goto("/this-page-does-not-exist");
    expect(response?.status()).toBe(404);
    await expect(heading(page)).toBeVisible();
  });

  test("robots.txt and sitemap.xml are served", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.ok()).toBe(true);
    expect(await robots.text()).toContain("Disallow: /api/");

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.ok()).toBe(true);
    const xml = await sitemap.text();
    expect(xml).toContain("/faq</loc>");
    expect(xml).not.toContain("/categories");
  });

  for (const path of ["/faq", "/about", "/search"]) {
    for (const theme of ["light", "dark"] as const) {
      test(`${path} has no serious accessibility problems (${theme})`, async ({ page }) => {
        await gotoInTheme(page, path, theme);
        await expectNoSeriousA11yProblems(page);
      });
    }
  }
});

test.describe("public search", () => {
  test("asks for more than two letters", async ({ page }) => {
    await page.goto("/search?q=ab");
    await expect(
      page.getByRole("heading", { name: id["searchPage.tooShort.title"] }),
    ).toBeVisible();
  });

  test("an unknown number gets a clear message and the page is not indexed", async ({ page }) => {
    await page.goto("/search?q=" + encodeURIComponent("9999/0001"));
    await expect(
      page.getByRole("heading", {
        name: id["searchPage.noExact.title"].replace("{term}", "9999/0001"),
      }),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
    await expect(page.getByLabel(id["searchPage.formLabel"])).toHaveValue("9999/0001");
  });

  test("a pasted check link that does not exist says so", async ({ page }) => {
    await page.goto("/search?q=" + encodeURIComponent("https://example.com/cek/E2E-NOPE-1"));
    await expect(
      page.getByRole("heading", { name: id["searchPage.linkNotFound.title"] }),
    ).toBeVisible();
  });

  test("a name with no match echoes the search and shows where the number is", async ({ page }) => {
    await page.goto("/search?q=Zzqxjvw");
    await expect(
      page.getByRole("heading", {
        name: id["searchPage.noResults.title"].replace("{term}", "Zzqxjvw"),
      }),
    ).toBeVisible();
    await expect(page.getByText("Zzqxjvw", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: id["searchPage.guide.title"] })).toBeVisible();
  });

  test("the form searches without JavaScript", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    await page.goto("/search");
    await page.getByLabel(id["searchPage.formLabel"]).fill("Zzqxjvw");
    await page.getByRole("button", { name: id["landing.verify.submit"], exact: true }).click();
    await expect(page).toHaveURL(/\/search\?q=Zzqxjvw$/);
    await context.close();
  });
});
