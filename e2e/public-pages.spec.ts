import { expect, test } from "@playwright/test";

test.describe("public pages", () => {
  for (const [path, title] of [
    ["/", /Certify/],
    ["/faq", /^FAQ \|/],
    ["/about", /^About \|/],
    ["/categories", /^Categories \|/],
  ] as const) {
    test(`${path} renders with a title`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveTitle(title);
    });
  }

  test("unknown routes answer 404 with the not-found screen", async ({ page }) => {
    const response = await page.goto("/this-page-does-not-exist");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("robots.txt and sitemap.xml are served", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.ok()).toBe(true);
    expect(await robots.text()).toContain("Disallow: /api/");

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.ok()).toBe(true);
    expect(await sitemap.text()).toContain("<urlset");
  });
});
