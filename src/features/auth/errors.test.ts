import { describe, expect, it } from "vitest";
import { isValidEmail, signInErrorKey, signUpErrorKey } from "./errors";

describe("signInErrorKey", () => {
  it.each([
    ["Invalid login credentials", "authPage.error.invalidCredentials"],
    ["Invalid email or password", "authPage.error.invalidCredentials"],
    ["Email not confirmed", "authPage.error.unconfirmed"],
    ["Please check your email and confirm your account", "authPage.error.unconfirmed"],
    ["Too many login attempts. Please try again later", "authPage.error.tooMany"],
    ["Authentication service is not configured", "authPage.error.unavailable"],
    ["Failed to fetch", "authPage.error.generic"],
  ])("%s", (message, key) => {
    expect(signInErrorKey(message)).toBe(key);
  });
});

describe("signUpErrorKey", () => {
  it.each([
    [409, "authPage.error.emailTaken"],
    [400, "authPage.error.invalidSignUp"],
    [429, "authPage.error.tooMany"],
    [403, "authPage.error.signUpClosed"],
    [502, "authPage.error.emailNotSent"],
    [500, "authPage.error.generic"],
  ])("%i", (status, key) => {
    expect(signUpErrorKey(status)).toBe(key);
  });
});

describe("isValidEmail", () => {
  it("accepts a normal address and rejects obvious mistakes", () => {
    expect(isValidEmail(" nama@contoh.id ")).toBe(true);
    expect(isValidEmail("nama@contoh")).toBe(false);
    expect(isValidEmail("nama contoh.id")).toBe(false);
  });
});
