import { expect, test } from "@playwright/test";
import { id } from "../src/contexts/language/translations/id";
import { expectNoSeriousA11yProblems, gotoInTheme } from "./support/a11y";

test.describe("certificate verification", () => {
  test("an unknown certificate number answers 404 and is not indexed", async ({ page }) => {
    const response = await page.goto("/cek/E2E-DOES-NOT-EXIST-123");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      id["checkPage.notFound.title"],
    );
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  });

  test("an unknown short link answers 404", async ({ request }) => {
    const response = await request.get("/c/redirect/e2enotarealid000", { maxRedirects: 0 });
    expect(response.status()).toBe(404);
  });

  const certNo = process.env.E2E_CERT_NO;

  test("a real certificate is server-rendered and marked noindex", async ({ page, request }) => {
    test.skip(!certNo, "Set E2E_CERT_NO to a certificate number that exists in this database.");

    // Server-rendered: the certificate number is in the HTML before any client JavaScript runs.
    const html = await (await request.get(`/cek/${certNo}`)).text();
    expect(html).toContain(certNo!);

    const response = await page.goto(`/cek/${certNo}`);
    expect(response?.status()).toBe(200);
    await expect(page.getByText(id["checkPage.status.valid"]).first()).toBeVisible();
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  });

  test("searching for an exact number opens the certificate", async ({ page }) => {
    test.skip(!certNo, "Set E2E_CERT_NO to a certificate number that exists in this database.");
    await page.goto(`/search?q=${encodeURIComponent(certNo!)}`);
    await expect(page).toHaveURL(new RegExp(`/cek/${certNo}$`));
  });

  test("both sides can be viewed and the link copied", async ({ page, context }) => {
    test.skip(!certNo, "Set E2E_CERT_NO to a certificate number that exists in this database.");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(`/cek/${certNo}`);

    const back = page.getByRole("button", { name: id["checkPage.imageBack"] });
    if (await back.count()) {
      await back.click();
      await expect(back).toHaveAttribute("aria-pressed", "true");
      await expect(
        page.getByRole("img", { name: new RegExp(id["checkPage.imageBack"]) }),
      ).toBeVisible();
    }

    await page.getByRole("button", { name: id["checkPage.share.copy"], exact: true }).click();
    await expect(
      page.getByRole("button", { name: id["checkPage.share.copied"], exact: true }),
    ).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/cek\//);
  });

  for (const theme of ["light", "dark"] as const) {
    test(`the check page has no serious accessibility problems (${theme})`, async ({ page }) => {
      test.skip(!certNo, "Set E2E_CERT_NO to a certificate number that exists in this database.");
      await gotoInTheme(page, `/cek/${certNo}`, theme);
      await expectNoSeriousA11yProblems(page);
    });

    test(`the not-found page has no serious accessibility problems (${theme})`, async ({
      page,
    }) => {
      await gotoInTheme(page, "/cek/E2E-DOES-NOT-EXIST-123", theme);
      await expectNoSeriousA11yProblems(page);
    });
  }
});
