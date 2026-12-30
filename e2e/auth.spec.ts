import { expect, test } from "@playwright/test";
import { id } from "../src/contexts/language/translations/id";
import { expectNoSeriousA11yProblems, gotoInTheme } from "./support/a11y";

const heading = (page: import("@playwright/test").Page) => page.getByRole("heading", { level: 1 });

test.describe("auth pages", () => {
  for (const [path, title, h1] of [
    ["/masuk", id["authPage.signIn.metaTitle"], id["authPage.signIn.title"]],
    ["/daftar", id["authPage.signUp.metaTitle"], id["authPage.signUp.title"]],
    ["/lupa-sandi", id["authPage.forgot.metaTitle"], id["authPage.forgot.title"]],
  ] as const) {
    test(`${path} renders with its title`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveTitle(`${title} | Certivo.cloud`);
      await expect(heading(page)).toHaveText(h1);
    });
  }

  test("sign-in checks the fields before sending anything", async ({ page }) => {
    await page.goto("/masuk");
    await page.getByLabel(id["authPage.field.email"]).fill("not-an-email");
    await page.getByRole("button", { name: id["authPage.signIn.submit"], exact: true }).click();
    await expect(page.getByText(id["authPage.error.email"])).toBeVisible();
    await expect(page.getByText(id["authPage.error.passwordRequired"])).toBeVisible();
    await expect(page.getByLabel(id["authPage.field.email"])).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  test("keeps a safe return path and drops other sites", async ({ page }) => {
    const signUp = () => page.getByRole("link", { name: id["site.account.signUp"], exact: true });

    await page.goto("/masuk?next=/invite/abc");
    await expect(signUp()).toHaveAttribute("href", "/daftar?next=%2Finvite%2Fabc");

    await page.goto("/masuk?next=//evil.example");
    await expect(signUp()).toHaveAttribute("href", "/daftar");
  });

  test("the forgot-password link opens the reset request page", async ({ page }) => {
    await page.goto("/masuk");
    await page.getByRole("link", { name: id["authPage.signIn.forgot"] }).click();
    await expect(page).toHaveURL(/\/lupa-sandi$/);
    await expect(heading(page)).toHaveText(id["authPage.forgot.title"]);
  });

  for (const path of ["/masuk", "/daftar"]) {
    for (const theme of ["light", "dark"] as const) {
      test(`${path} has no serious accessibility problems (${theme})`, async ({ page }) => {
        await gotoInTheme(page, path, theme);
        await expectNoSeriousA11yProblems(page);
      });
    }
  }
});
