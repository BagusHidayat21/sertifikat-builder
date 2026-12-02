import type { TranslationKey } from "@/contexts/language/config";

/**
 * Turns the error of a sign-in attempt into a message key. Supabase answers in English, and the
 * auth context rewrites some of those answers, so both wordings are matched.
 */
export function signInErrorKey(message: string): TranslationKey {
  const text = message.toLowerCase();
  if (text.includes("not confirmed") || text.includes("confirm your account")) {
    return "authPage.error.unconfirmed";
  }
  if (text.includes("too many")) return "authPage.error.tooMany";
  if (text.includes("not configured")) return "authPage.error.unavailable";
  if (text.includes("invalid") || text.includes("credentials")) {
    return "authPage.error.invalidCredentials";
  }
  return "authPage.error.generic";
}

/** Message key for a failed POST /api/auth/register, from its HTTP status. */
export function signUpErrorKey(status: number): TranslationKey {
  switch (status) {
    case 409:
      return "authPage.error.emailTaken";
    case 400:
      return "authPage.error.invalidSignUp";
    case 429:
      return "authPage.error.tooMany";
    case 403:
      return "authPage.error.signUpClosed";
    case 502:
      return "authPage.error.emailNotSent";
    default:
      return "authPage.error.generic";
  }
}

/** Minimum password lengths: new accounts need 8, older accounts may still have 6. */
export const PASSWORD_MIN_SIGN_UP = 8;
export const PASSWORD_MIN_SIGN_IN = 6;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}
