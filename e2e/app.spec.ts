import { expect, test } from "@playwright/test";
import { id } from "../src/contexts/language/translations/id";
import { expectNoSeriousA11yProblems, gotoInTheme } from "./support/a11y";
import { hasLoginAccount, signIn } from "./support/session";

test.describe("app behind sign-in", () => {
  for (const path of ["/dashboard", "/dashboard/baru", "/org/any-organization"]) {
    test(`${path} sends visitors to sign in, and comes back afterwards`, async ({ request }) => {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(307);
      expect(response.headers().location).toBe(`/masuk?next=${encodeURIComponent(path)}`);
    });
  }

  test("the redirect works without JavaScript", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/masuk\?next=%2Fdashboard$/);
    await context.close();
  });
});

test.describe("signed in", () => {
  test.skip(
    !hasLoginAccount,
    "Set E2E_LOGIN_EMAIL and E2E_LOGIN_PASSWORD (see e2e/support/session.ts)",
  );

  test("signing in opens the organization with its sections", async ({ page }) => {
    await signIn(page);
    await expect(page).toHaveURL(/\/org\/[a-z0-9-]+$/);
    const nav = page.getByRole("navigation", { name: id["app.nav.label"] });
    await expect(nav.getByRole("link", { name: id["app.nav.overview"] })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("an organization the account does not belong to answers 404", async ({ page }) => {
    await signIn(page);
    const response = await page.goto("/org/not-a-member-of-this-one");
    expect(response?.status()).toBe(404);
  });

  test("the organization list is reachable from the switcher", async ({ page }) => {
    await signIn(page);
    await page.getByRole("button", { name: id["app.org.switch"] }).click();
    await page.getByRole("menuitem", { name: id["app.org.all"] }).click();
    await expect(page.getByRole("heading", { name: id["app.org.pickTitle"] })).toBeVisible();
  });

  for (const theme of ["light", "dark"] as const) {
    test(`the overview has no serious accessibility problems (${theme})`, async ({ page }) => {
      await signIn(page);
      const overview = new URL(page.url()).pathname;
      await gotoInTheme(page, overview, theme);
      await expectNoSeriousA11yProblems(page);
    });
  }
});
