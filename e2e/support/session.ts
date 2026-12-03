import { expect, type Page } from "@playwright/test";
import { id } from "../../src/contexts/language/translations/id";

/**
 * An account to sign in with, from the environment. Against the local stack (pnpm db:start) the
 * seed account works: E2E_LOGIN_EMAIL=owner@certify.local E2E_LOGIN_PASSWORD=certify-local-dev.
 * Tests that need it are skipped when it is not set. Never put a real account's password here.
 */
export const loginAccount = {
  email: process.env.E2E_LOGIN_EMAIL ?? "",
  password: process.env.E2E_LOGIN_PASSWORD ?? "",
};

export const hasLoginAccount = Boolean(loginAccount.email && loginAccount.password);

/** Signs in through /masuk and waits until the app has taken over. */
export async function signIn(page: Page, next = "/dashboard") {
  await page.goto(`/masuk?next=${encodeURIComponent(next)}`);
  await page.getByLabel(id["authPage.field.email"]).fill(loginAccount.email);
  await page.getByLabel(id["authPage.field.password"], { exact: true }).fill(loginAccount.password);
  await page.getByRole("button", { name: id["authPage.signIn.submit"], exact: true }).click();
  await expect(page).not.toHaveURL(/\/masuk/);
}
