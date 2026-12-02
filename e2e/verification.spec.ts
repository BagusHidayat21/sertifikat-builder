import { expect, test } from "@playwright/test";
import { id } from "../src/contexts/language/translations/id";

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
    await expect(page.getByText(id["checkPage.valid"]).first()).toBeVisible();
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  });

  test("searching for an exact number opens the certificate", async ({ page }) => {
    test.skip(!certNo, "Set E2E_CERT_NO to a certificate number that exists in this database.");
    await page.goto(`/search?q=${encodeURIComponent(certNo!)}`);
    await expect(page).toHaveURL(new RegExp(`/cek/${certNo}$`));
  });
});
