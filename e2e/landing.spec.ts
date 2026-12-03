import { expect, test } from "@playwright/test";
import { en } from "../src/contexts/language/translations/en";
import { id } from "../src/contexts/language/translations/id";
import { expectNoSeriousA11yProblems, gotoInTheme } from "./support/a11y";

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

  test("'Try it free' opens the sign-up page", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("main")
      .getByRole("link", { name: id["site.account.signUp"] })
      .first()
      .click();
    await expect(page).toHaveURL(/\/daftar$/);
    await expect(heading(page)).toHaveText(id["authPage.signUp.title"]);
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

  test("the phone menu closes before following an #anchor link", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await page.getByRole("button", { name: id["site.nav.openMenu"] }).click();
    await page.getByRole("dialog").getByRole("link", { name: id["site.nav.howItWorks"] }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/#cara-kerja$/);
    await expect(page.locator("#cara-kerja")).toBeInViewport();
  });

  test("closing the phone menu keeps the scroll position", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await page.evaluate(() => window.scrollTo({ top: 2000, behavior: "instant" }));
    for (let round = 0; round < 2; round++) {
      await page.getByRole("button", { name: id["site.nav.openMenu"] }).click();
      await page.getByRole("button", { name: id["site.nav.closeMenu"] }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      expect(await page.evaluate(() => window.scrollY)).toBe(2000);
    }
  });

  test("the feature tabs switch with a click and keep every panel in the HTML", async ({
    page,
    request,
  }) => {
    const html = await (await request.get("/")).text();
    expect(html).toContain(id["landing.tabs.team.title"]);

    await page.goto("/");
    const tab = page.getByRole("tab", { name: id["landing.tabs.email.tab"] });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { name: id["landing.tabs.email.title"] })).toBeVisible();
    await expect(page.getByRole("heading", { name: id["landing.tabs.editor.title"] })).toBeHidden();
  });

  test("a header link opens the next page at its top", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
    );
    await page
      .getByRole("banner")
      .getByRole("link", { name: id["site.nav.faq"], exact: true })
      .click();
    await expect(page).toHaveURL(/\/faq$/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("'Try it free' in the phone menu closes the menu and opens the sign-up page", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await page.getByRole("button", { name: id["site.nav.openMenu"] }).click();
    await page.getByRole("dialog").getByRole("link", { name: id["site.account.signUp"] }).click();
    await expect(page).toHaveURL(/\/daftar$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("the example animation can be paused, and starts paused with reduced motion", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const play = page.getByRole("button", { name: id["landing.specimen.play"] });
    await expect(play).toBeVisible();
    await play.click();
    await expect(page.getByRole("button", { name: id["landing.specimen.pause"] })).toBeVisible();
  });

  for (const theme of ["light", "dark"] as const) {
    test(`has no serious accessibility problems (${theme})`, async ({ page }) => {
      await gotoInTheme(page, "/", theme);
      await expectNoSeriousA11yProblems(page);
    });
  }
});
